import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { cliente, consultar, novaConta, subirApi, zerarBanco } from './ambiente.js';

let api;

before(async () => {
  await zerarBanco();
  api = await subirApi();
});
after(() => api.parar());

describe('A02 · senha e sessão armazenadas com segurança', () => {
  test('senha guardada como hash argon2id, nunca em texto', async () => {
    const conta = await novaConta(api.base, { senha: 'minha senha secreta' });
    const [{ senha_hash: hash }] = await consultar('SELECT senha_hash FROM usuarios WHERE email = $1', [conta.email]);
    assert.match(hash, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/u);
    assert.ok(!hash.includes('minha senha secreta'));
  });

  test('banco guarda só o SHA-256 do token; o valor do cookie não aparece na tabela', async () => {
    const conta = await novaConta(api.base);
    const token = conta.cookie.split('=')[1];
    assert.ok(token.length >= 43, 'token com 256 bits');
    const linhas = await consultar('SELECT encode(token_hash, $2) AS h FROM sessoes WHERE usuario_id = $1', [
      conta.usuario.id,
      'escape',
    ]);
    assert.equal(linhas.length, 1);
    assert.ok(!linhas[0].h.includes(token));
    const [{ n }] = await consultar('SELECT octet_length(token_hash) AS n FROM sessoes WHERE usuario_id = $1', [conta.usuario.id]);
    assert.equal(n, 32);
  });

  test('cookie HttpOnly, SameSite=Strict, Path=/ e com validade', async () => {
    const c = cliente(api.base);
    const r = await c.post('/api/auth/registro', { json: { nome: 'Lia', email: 'lia@t.com', senha: '12345678' } });
    assert.match(r.setCookie, /^petship_sessao=/u);
    assert.match(r.setCookie, /HttpOnly/u);
    assert.match(r.setCookie, /SameSite=Strict/u);
    assert.match(r.setCookie, /Path=\//u);
    assert.match(r.setCookie, /Expires=/u);
  });

  test('em produção (HTTPS) o cookie é Secure e usa o prefixo __Host-', async () => {
    const prod = await subirApi({ COOKIE_SECURE: 'true' });
    try {
      const r = await cliente(prod.base).post('/api/auth/registro', {
        json: { nome: 'Rui', email: 'rui@t.com', senha: '12345678' },
      });
      assert.match(r.setCookie, /^__Host-petship_sessao=/u);
      assert.match(r.setCookie, /Secure/u);
      assert.doesNotMatch(r.setCookie, /Domain=/u);
    } finally {
      await prod.parar();
    }
  });

  test('respostas de autenticação e do painel não ficam em cache', async () => {
    const conta = await novaConta(api.base);
    for (const rota of ['/api/auth/me', '/api/pets']) {
      assert.equal((await conta.get(rota)).headers.get('cache-control'), 'no-store');
    }
  });
});

describe('A07 · login', () => {
  test('e-mail inexistente e senha errada: mesmo status e mesma mensagem (sem enumeração)', async () => {
    const conta = await novaConta(api.base);
    const c = cliente(api.base);
    const errada = await c.post('/api/auth/login', { json: { email: conta.email, senha: 'senha-errada' } });
    const inexistente = await c.post('/api/auth/login', { json: { email: 'nao.existe@t.com', senha: 'senha-errada' } });
    assert.equal(errada.status, 401);
    assert.deepEqual(errada.dados, inexistente.dados);
  });

  test('e-mail não diferencia maiúsculas', async () => {
    const conta = await novaConta(api.base);
    const r = await cliente(api.base).post('/api/auth/login', { json: { email: conta.email.toUpperCase(), senha: conta.senha } });
    assert.equal(r.status, 200);
  });

  test('logout revoga a sessão no servidor (cookie antigo para de funcionar)', async () => {
    const conta = await novaConta(api.base);
    const antigo = conta.cookie;
    assert.equal((await conta.post('/api/auth/logout')).status, 204);
    const r = await cliente(api.base).get('/api/auth/me', { cabecalhos: { cookie: antigo } });
    assert.equal(r.status, 401);
  });

  test('novo login no mesmo navegador encerra a sessão anterior (fixação de sessão)', async () => {
    const conta = await novaConta(api.base);
    const antigo = conta.cookie;
    await conta.post('/api/auth/login', { json: { email: conta.email, senha: conta.senha } });
    assert.notEqual(conta.cookie, antigo);
    assert.equal((await cliente(api.base).get('/api/auth/me', { cabecalhos: { cookie: antigo } })).status, 401);
    assert.equal((await conta.get('/api/auth/me')).status, 200);
  });

  test('sessão expirada não vale', async () => {
    const conta = await novaConta(api.base);
    await consultar("UPDATE sessoes SET expira_em = now() - interval '1 minute' WHERE usuario_id = $1", [conta.usuario.id]);
    assert.equal((await conta.get('/api/auth/me')).status, 401);
  });

  test('senha fraca ou gigante é recusada no cadastro', async () => {
    const c = cliente(api.base);
    for (const senha of ['1234567', 'x'.repeat(129)]) {
      const r = await c.post('/api/auth/registro', { json: { nome: 'Zé', email: `z${senha.length}@t.com`, senha } });
      assert.equal(r.status, 400);
    }
  });

  test('e-mail repetido → 409', async () => {
    const conta = await novaConta(api.base);
    const r = await cliente(api.base).post('/api/auth/registro', { json: { nome: 'Outro', email: conta.email, senha: '12345678' } });
    assert.equal(r.status, 409);
  });
});

describe('A07 · força bruta', () => {
  test('após 3 falhas de login o IP recebe 429 (limite reduzido para o teste)', async () => {
    const limitada = await subirApi({ LIMITE_LOGIN: '3' });
    try {
      const conta = await novaConta(limitada.base);
      const c = cliente(limitada.base);
      const status = [];
      for (let i = 0; i < 5; i++) {
        status.push((await c.post('/api/auth/login', { json: { email: conta.email, senha: `errada-${i}` } })).status);
      }
      assert.deepEqual(status, [401, 401, 401, 429, 429]);
      const bloqueado = await c.post('/api/auth/login', { json: { email: conta.email, senha: conta.senha } });
      assert.equal(bloqueado.status, 429, 'nem a senha certa passa durante o bloqueio');
      assert.ok(bloqueado.headers.get('ratelimit'), 'informa o limite no cabeçalho RateLimit');
    } finally {
      await limitada.parar();
    }
  });

  test('cadastros em massa do mesmo IP → 429', async () => {
    const limitada = await subirApi({ LIMITE_REGISTRO: '2' });
    try {
      const c = cliente(limitada.base);
      const status = [];
      for (let i = 0; i < 3; i++) {
        status.push((await c.post('/api/auth/registro', { json: { nome: 'Bot', email: `bot${i}@t.com`, senha: '12345678' } })).status);
      }
      assert.deepEqual(status, [201, 201, 429]);
    } finally {
      await limitada.parar();
    }
  });
});
