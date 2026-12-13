import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { cliente, consultar, novaConta, subirApi, zerarBanco } from './ambiente.js';

let api, ana, anonimo, pet, token;

before(async () => {
  await zerarBanco();
  api = await subirApi();
  ana = await novaConta(api.base);
  anonimo = cliente(api.base);
  pet = (await ana.post('/api/pets', { json: { nome: 'Rex', especie: 'cao', descricao: 'Coleira azul' } })).dados;
  token = (await ana.post(`/api/pets/${pet.id}/coleiras`)).dados.token;
});
after(() => api.parar());

describe('A04 · página pública do QR', () => {
  test('mostra só o pet: nada de e-mail, nome ou id do tutor', async () => {
    const r = await anonimo.get(`/api/public/coleiras/${token}`);
    assert.equal(r.status, 200);
    assert.deepEqual(Object.keys(r.dados).sort(), ['alertaDescricao', 'especie', 'fotoUrl', 'nome', 'perdido', 'porte']);
    const texto = JSON.stringify(r.dados);
    for (const segredo of [ana.email, ana.usuario.nome, ana.usuario.id, pet.id]) assert.ok(!texto.includes(segredo));
  });

  test('token é UUID v4 aleatório (122 bits): não dá para adivinhar o QR de outro pet', async () => {
    assert.match(token, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u);
  });

  test('token inexistente, mal formado e de coleira desativada: mesma resposta', async () => {
    const novo = (await ana.post(`/api/pets/${pet.id}/coleiras`)).dados.token;
    const respostas = await Promise.all([
      anonimo.get(`/api/public/coleiras/${token}`),
      anonimo.get('/api/public/coleiras/7a2a5c8e-1f7e-4c1b-9a51-1c7f0b2d9e10'),
      anonimo.get('/api/public/coleiras/123'),
    ]);
    for (const r of respostas) {
      assert.equal(r.status, 404);
      assert.deepEqual(r.dados, respostas[0].dados);
    }
    assert.equal((await anonimo.get(`/api/public/coleiras/${novo}`)).status, 200);
    token = novo;
  });

  test('localização de quem leu o QR é guardada arredondada (~110 m)', async () => {
    await anonimo.post(`/api/public/coleiras/${token}/leituras`, { json: { lat: -19.7512345, lng: -47.9318765 } });
    const [linha] = await consultar('SELECT lat::text, lng::text FROM leituras ORDER BY criada_em DESC LIMIT 1');
    assert.deepEqual(linha, { lat: '-19.751', lng: '-47.932' });
  });

  test('o tutor é notificado, mas a notificação não leva dados de quem encontrou', async () => {
    const antes = api.notificacoes.length;
    await anonimo.post(`/api/public/coleiras/${token}/leituras`, { json: { contato: '34 99999-0000' } });
    const n = api.notificacoes[antes];
    assert.equal(n.usuarioId, ana.usuario.id);
    assert.ok(!JSON.stringify(n).includes('99999'));
  });

  test('alertas públicos não trazem tutor nem token da coleira', async () => {
    await ana.post(`/api/pets/${pet.id}/alertas`, { json: { lat: -19.75, lng: -47.93 } });
    const r = await anonimo.get('/api/public/alertas?lat=-19.75&lng=-47.93');
    assert.equal(r.dados.length, 1);
    const texto = JSON.stringify(r.dados);
    for (const segredo of [ana.email, ana.usuario.id, token]) assert.ok(!texto.includes(segredo));
  });

  test('limites contra consultas caras: raio máximo 20 km e página máxima 1000', async () => {
    assert.equal((await anonimo.get('/api/public/alertas?lat=0&lng=0&raioKm=21')).status, 400);
    assert.equal((await anonimo.get('/api/public/adocoes?page=1001')).status, 400);
  });
});

describe('A05 · cabeçalhos e configuração', () => {
  test('cabeçalhos de segurança em todas as respostas da API', async () => {
    const r = await anonimo.get('/api/public/adocoes');
    const h = r.headers;
    assert.equal(h.get('content-security-policy'), "default-src 'none';frame-ancestors 'none';base-uri 'none';form-action 'none'");
    assert.equal(h.get('x-content-type-options'), 'nosniff');
    assert.equal(h.get('x-frame-options'), 'SAMEORIGIN');
    assert.equal(h.get('referrer-policy'), 'no-referrer');
    assert.match(h.get('strict-transport-security'), /max-age=\d+/u);
    assert.equal(h.get('cross-origin-resource-policy'), 'same-origin');
    assert.equal(h.get('x-powered-by'), null, 'não revela o Express');
  });

  test('rota desconhecida → 404 em JSON', async () => {
    const r = await anonimo.get('/api/nao-existe');
    assert.equal(r.status, 404);
    assert.equal(r.dados.erro.codigo, 'NAO_ENCONTRADO');
  });

  test('erros não vazam stack trace, SQL ou caminhos do servidor', async () => {
    const r = await anonimo.post('/api/auth/login', { corpo: '{"email": ', cabecalhos: { 'content-type': 'application/json' } });
    assert.equal(r.status, 400);
    const texto = JSON.stringify(r.dados);
    for (const vazamento of ['at ', 'node_modules', '/home/', 'SyntaxError', 'stack']) assert.ok(!texto.includes(vazamento), vazamento);
  });

  test('erro inesperado vira 500 genérico e é registrado no log (sem detalhes para o cliente)', async () => {
    await consultar('ALTER TABLE solicitacoes_adocao RENAME TO solicitacoes_tmp');
    try {
      const ong = await novaConta(api.base, { tipo: 'ong' });
      const animal = (await ong.post('/api/pets', { json: { nome: 'Bia', especie: 'gato', disponivelAdocao: true } })).dados;
      const r = await ana.post(`/api/adocoes/${animal.id}/solicitacoes`, { json: {} });
      assert.equal(r.status, 500);
      assert.deepEqual(r.dados, { erro: { codigo: 'ERRO_INTERNO', mensagem: 'Erro interno. Tente novamente.' } });
      assert.ok(api.logs.some((l) => l.evento === 'erro_interno'));
    } finally {
      await consultar('ALTER TABLE solicitacoes_tmp RENAME TO solicitacoes_adocao');
    }
  });

  test('health check responde sem expor versões', async () => {
    const r = await anonimo.get('/health');
    assert.deepEqual(r.dados, { status: 'ok' });
  });
});
