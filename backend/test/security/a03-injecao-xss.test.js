import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { cliente, consultar, novaConta, subirApi, zerarBanco } from './ambiente.js';

let api, ana, anonimo, pet;

const PAYLOADS_SQL = [
  "' OR '1'='1",
  "' OR 1=1 --",
  "'; DROP TABLE usuarios; --",
  "1' UNION SELECT email, senha_hash FROM usuarios --",
  "admin'/*",
  '1; SELECT pg_sleep(5)',
];

before(async () => {
  await zerarBanco();
  api = await subirApi();
  ana = await novaConta(api.base);
  anonimo = cliente(api.base);
  pet = (await ana.post('/api/pets', { json: { nome: 'Rex', especie: 'cao' } })).dados;
});
after(() => api.parar());

const totalUsuarios = async () => (await consultar('SELECT count(*)::int AS n FROM usuarios'))[0].n;

describe('A03 · SQL injection', () => {
  test('payloads no e-mail e na senha do login não autenticam nem quebram a API', async () => {
    for (const p of PAYLOADS_SQL) {
      for (const json of [{ email: p, senha: p }, { email: ana.email, senha: p }, { email: `${ana.email}${p}`, senha: 'x' }]) {
        const r = await anonimo.post('/api/auth/login', { json });
        assert.ok([400, 401].includes(r.status), `${r.status} para ${JSON.stringify(json)}`);
      }
    }
  });

  test('payloads nos parâmetros de rota e na query string → 4xx, nunca 500', async () => {
    const inicio = Date.now();
    for (const p of PAYLOADS_SQL) {
      const e = encodeURIComponent(p);
      const respostas = await Promise.all([
        ana.get(`/api/pets/${e}`),
        ana.get(`/api/pets?page=${e}`),
        anonimo.get(`/api/public/coleiras/${e}`),
        anonimo.get(`/api/public/adocoes?especie=${e}`),
        anonimo.get(`/api/public/alertas?lat=${e}&lng=0`),
        anonimo.get(`/api/public/alertas?lat=0&lng=0&raioKm=${e}`),
      ]);
      for (const r of respostas) assert.ok(r.status >= 400 && r.status < 500, `status ${r.status} para ${p}`);
    }
    assert.ok(Date.now() - inicio < 4000, 'nenhum pg_sleep foi executado');
  });

  test('payload SQL salvo como texto é devolvido igual, sem efeito no banco', async () => {
    const antes = await totalUsuarios();
    const nome = "Rex'; DROP TABLE pets; --";
    const r = await ana.post('/api/pets', { json: { nome, especie: 'cao', descricao: PAYLOADS_SQL.join('\n') } });
    assert.equal(r.status, 201);
    assert.equal((await ana.get(`/api/pets/${r.dados.id}`)).dados.nome, nome);
    assert.equal(await totalUsuarios(), antes);
    assert.equal((await consultar("SELECT to_regclass('public.pets') AS t"))[0].t, 'pets');
  });

  test('JSON com tipos inesperados (objeto, array, número) no lugar de texto → 400', async () => {
    for (const email of [{ $ne: null }, ['a@b.com'], 123, true]) {
      const r = await anonimo.post('/api/auth/login', { json: { email, senha: 'x' } });
      assert.equal(r.status, 400, JSON.stringify(email));
    }
  });
});

describe('A03 · XSS', () => {
  const XSS = '<img src=x onerror=alert(document.cookie)><script>alert(1)</script>';

  test('a API devolve o texto como dado JSON, nunca como HTML', async () => {
    const r = await ana.post('/api/pets', { json: { nome: 'Tom', especie: 'gato', descricao: XSS } });
    assert.equal(r.status, 201);
    const coleira = await ana.post(`/api/pets/${r.dados.id}/coleiras`);
    await ana.post(`/api/pets/${r.dados.id}/alertas`, { json: { lat: 1, lng: 1, descricao: XSS } });
    const publica = await anonimo.get(`/api/public/coleiras/${coleira.dados.token}`);
    assert.match(publica.headers.get('content-type'), /^application\/json/u);
    assert.equal(publica.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(publica.dados.alertaDescricao, XSS);
  });

  test('mensagem de quem encontrou o pet com script é guardada como texto', async () => {
    const { dados } = await ana.post(`/api/pets/${pet.id}/coleiras`);
    const r = await anonimo.post(`/api/public/coleiras/${dados.token}/leituras`, { json: { mensagem: XSS, contato: '"><svg/onload=alert(1)>' } });
    assert.equal(r.status, 201);
    const [leitura] = (await ana.get(`/api/pets/${pet.id}/leituras`)).dados;
    assert.equal(leitura.mensagem, XSS);
  });

  test('caracteres de controle (quebra de cabeçalho, byte nulo) são recusados em campos de uma linha', async () => {
    for (const nome of ['Rex\r\nSet-Cookie: x=1', 'Rex\u0000', 'Rex\u001b[31m']) {
      const r = await ana.post('/api/pets', { json: { nome, especie: 'cao' } });
      assert.equal(r.status, 400, JSON.stringify(nome));
    }
  });
});
