import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { cliente, consultar, novaConta, subirApi, zerarBanco } from './ambiente.js';

let api, ana, bruno, ong, anonimo, petDaAna, alertaDaAna, animalDaOng;

before(async () => {
  await zerarBanco();
  api = await subirApi();
  ana = await novaConta(api.base);
  bruno = await novaConta(api.base);
  ong = await novaConta(api.base, { tipo: 'ong' });
  anonimo = cliente(api.base);

  petDaAna = (await ana.post('/api/pets', { json: { nome: 'Rex', especie: 'cao' } })).dados;
  await ana.post(`/api/pets/${petDaAna.id}/coleiras`);
  alertaDaAna = (await ana.post(`/api/pets/${petDaAna.id}/alertas`, { json: { lat: -19.75, lng: -47.93 } })).dados;
  animalDaOng = (await ong.post('/api/pets', { json: { nome: 'Mel', especie: 'gato', disponivelAdocao: true } })).dados;
});

after(() => api.parar());

describe('A01 · rotas privadas exigem sessão', () => {
  const rotas = [
    ['get', '/api/auth/me'],
    ['get', '/api/pets'],
    ['post', '/api/pets'],
    ['get', () => `/api/pets/${petDaAna.id}`],
    ['put', () => `/api/pets/${petDaAna.id}`],
    ['delete', () => `/api/pets/${petDaAna.id}`],
    ['post', () => `/api/pets/${petDaAna.id}/coleiras`],
    ['get', () => `/api/pets/${petDaAna.id}/coleira/qr.png`],
    ['get', () => `/api/pets/${petDaAna.id}/leituras`],
    ['post', () => `/api/pets/${petDaAna.id}/alertas`],
    ['patch', () => `/api/alertas/${alertaDaAna.id}`],
    ['post', () => `/api/adocoes/${animalDaOng.id}/solicitacoes`],
    ['post', '/api/push/inscricoes'],
  ];
  for (const [metodo, rota] of rotas) {
    const nome = typeof rota === 'string' ? rota : rota.toString().split('`')[1].replace(/\$\{[^}]+\}/gu, ':id');
    test(`${metodo.toUpperCase()} ${nome} → 401`, async () => {
      const r = await anonimo[metodo](typeof rota === 'string' ? rota : rota(), metodo === 'get' ? {} : { json: {} });
      assert.equal(r.status, 401);
      assert.equal(r.dados.erro.codigo, 'NAO_AUTENTICADO');
    });
  }

  test('cookie forjado ou de formato estranho → 401', async () => {
    for (const valor of ['abc', 'x'.repeat(43), "' OR 1=1 --", '../../etc/passwd']) {
      const r = await anonimo.get('/api/pets', { cabecalhos: { cookie: `petship_sessao=${valor}` } });
      assert.equal(r.status, 401, valor);
    }
  });
});

describe('A01 · IDOR: Bruno não alcança nada do pet da Ana', () => {
  test('ler, editar, apagar, gerar coleira, baixar QR, ver leituras, criar alerta → 404', async () => {
    const id = petDaAna.id;
    const respostas = await Promise.all([
      bruno.get(`/api/pets/${id}`),
      bruno.put(`/api/pets/${id}`, { json: { nome: 'Roubado', especie: 'cao' } }),
      bruno.delete(`/api/pets/${id}`),
      bruno.post(`/api/pets/${id}/coleiras`),
      bruno.get(`/api/pets/${id}/coleira/qr.png`),
      bruno.get(`/api/pets/${id}/leituras`),
      bruno.post(`/api/pets/${id}/alertas`, { json: { lat: 0, lng: 0 } }),
      bruno.get(`/api/pets/${id}/solicitacoes`),
      bruno.patch(`/api/alertas/${alertaDaAna.id}`, { json: { status: 'encontrado' } }),
    ]);
    for (const r of respostas) assert.equal(r.status, 404);
  });

  test('o pet da Ana continua intacto', async () => {
    const r = await ana.get(`/api/pets/${petDaAna.id}`);
    assert.equal(r.status, 200);
    assert.equal(r.dados.nome, 'Rex');
    assert.ok(r.dados.alertaAtivo);
    const [{ total }] = await consultar('SELECT count(*)::int AS total FROM coleiras WHERE pet_id = $1', [petDaAna.id]);
    assert.equal(total, 1);
  });

  test('pet inexistente e pet de outra pessoa dão a mesma resposta (não revela IDs)', async () => {
    const outro = await bruno.get(`/api/pets/${petDaAna.id}`);
    const inexistente = await bruno.get('/api/pets/7a2a5c8e-1f7e-4c1b-9a51-1c7f0b2d9e10');
    assert.deepEqual(outro.dados, inexistente.dados);
  });

  test('a listagem só traz os pets da própria conta', async () => {
    const r = await bruno.get('/api/pets');
    assert.deepEqual(r.dados, []);
  });
});

describe('A01 · mass assignment e regras de papel', () => {
  test('não dá para escolher o responsável ao cadastrar', async () => {
    const r = await bruno.post('/api/pets', { json: { nome: 'X', especie: 'cao', responsavelId: ana.usuario.id } });
    assert.equal(r.status, 400);
  });

  test('não dá para virar "admin" ou escolher o próprio id no cadastro', async () => {
    const c = cliente(api.base);
    for (const extra of [{ tipo: 'admin' }, { id: ana.usuario.id }, { senhaHash: 'x' }]) {
      const r = await c.post('/api/auth/registro', {
        json: { nome: 'Eva', email: `eva${Math.random()}@t.com`, senha: '12345678', ...extra },
      });
      assert.equal(r.status, 400, JSON.stringify(extra));
    }
  });

  test('tutor não coloca animal para adoção (só ONG)', async () => {
    const r = await bruno.post('/api/pets', { json: { nome: 'X', especie: 'cao', disponivelAdocao: true } });
    assert.equal(r.status, 403);
  });

  test('ONG não solicita adoção do próprio animal; pedido repetido dá 409', async () => {
    assert.equal((await ong.post(`/api/adocoes/${animalDaOng.id}/solicitacoes`, { json: {} })).status, 403);
    assert.equal((await bruno.post(`/api/adocoes/${animalDaOng.id}/solicitacoes`, { json: {} })).status, 201);
    assert.equal((await bruno.post(`/api/adocoes/${animalDaOng.id}/solicitacoes`, { json: {} })).status, 409);
  });

  test('não dá para pedir adoção de um pet que não está na vitrine', async () => {
    assert.equal((await bruno.post(`/api/adocoes/${petDaAna.id}/solicitacoes`, { json: {} })).status, 404);
  });

  test('só a ONG vê os dados de contato dos adotantes', async () => {
    const daOng = await ong.get(`/api/pets/${animalDaOng.id}/solicitacoes`);
    assert.equal(daOng.dados[0].adotante.email, bruno.email);
    assert.equal((await bruno.get(`/api/pets/${animalDaOng.id}/solicitacoes`)).status, 404);
  });
});

describe('A01 · path traversal nas fotos', () => {
  for (const caminho of [
    '/api/fotos/..%2F..%2Fpackage.json',
    '/api/fotos/..%2f..%2f..%2fetc%2fpasswd',
    '/api/fotos/%2e%2e%2fpackage.json',
    '/api/fotos/....%2F%2Fpackage.json',
    '/api/fotos/foto.png%00.jpg',
    '/api/fotos/7a2a5c8e-1f7e-4c1b-9a51-1c7f0b2d9e10.png',
  ]) {
    test(`${caminho} → 404 sem conteúdo do servidor`, async () => {
      const r = await anonimo.get(caminho);
      assert.equal(r.status, 404);
      assert.ok(!JSON.stringify(r.dados).includes('dependencies'));
    });
  }
});
