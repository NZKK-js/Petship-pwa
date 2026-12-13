import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { PNG_1PX, URL_FRONT, cliente, multipart, novaConta, subirApi, zerarBanco } from './ambiente.js';

let api, ana, anonimo;

before(async () => {
  await zerarBanco();
  api = await subirApi();
  ana = await novaConta(api.base);
  anonimo = cliente(api.base);
});
after(() => api.parar());

describe('Upload de foto', () => {
  test('PNG real é aceito, salvo com nome aleatório e servido com cabeçalhos seguros', async () => {
    const r = await ana.post('/api/pets', {
      corpo: multipart({ nome: 'Rex', especie: 'cao' }, { conteudo: PNG_1PX, tipo: 'image/png', nome: '../../../etc/passwd.png' }),
    });
    assert.equal(r.status, 201);
    assert.match(r.dados.fotoUrl, /^\/api\/fotos\/[0-9a-f-]{36}\.png$/u, 'nome do usuário é ignorado');
    const foto = await anonimo.get(r.dados.fotoUrl);
    assert.equal(foto.status, 200);
    assert.equal(foto.headers.get('content-type'), 'image/png');
    assert.equal(foto.headers.get('x-content-type-options'), 'nosniff');
    assert.match(foto.headers.get('content-security-policy'), /sandbox/u);
    assert.ok(foto.dados.equals(PNG_1PX));
  });

  test('arquivo com extensão e Content-Type de imagem, mas conteúdo HTML/SVG/script → 400', async () => {
    const falsos = [
      ['<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>', 'image/svg+xml', 'x.svg'],
      ['<html><script>alert(1)</script></html>', 'image/png', 'x.png'],
      ['<?php system($_GET["c"]); ?>', 'image/jpeg', 'x.jpg'],
      ['GIF89a<script>alert(1)</script>', 'image/gif', 'x.gif'],
    ];
    for (const [conteudo, tipo, nome] of falsos) {
      const r = await ana.post('/api/pets', { corpo: multipart({ nome: 'X', especie: 'cao' }, { conteudo: Buffer.from(conteudo.padEnd(40)), tipo, nome }) });
      assert.equal(r.status, 400, nome);
    }
  });

  test('foto acima de 5 MB → 413 e nada é salvo', async () => {
    const grande = Buffer.concat([PNG_1PX, Buffer.alloc(5 * 1024 * 1024 + 10)]);
    const r = await ana.post('/api/pets', { corpo: multipart({ nome: 'Grande', especie: 'cao' }, { conteudo: grande, tipo: 'image/png', nome: 'g.png' }) });
    assert.equal(r.status, 413);
    const lista = (await ana.get('/api/pets')).dados;
    assert.ok(!lista.some((p) => p.nome === 'Grande'));
  });

  test('campo de arquivo com outro nome ou dois arquivos → 400', async () => {
    const form = new FormData();
    form.append('nome', 'X');
    form.append('especie', 'cao');
    form.append('avatar', new Blob([PNG_1PX], { type: 'image/png' }), 'a.png');
    assert.equal((await ana.post('/api/pets', { corpo: form })).status, 400);

    const dois = multipart({ nome: 'X', especie: 'cao' }, { conteudo: PNG_1PX, tipo: 'image/png', nome: 'a.png' });
    dois.append('foto', new Blob([PNG_1PX], { type: 'image/png' }), 'b.png');
    assert.equal((await ana.post('/api/pets', { corpo: dois })).status, 400);
  });
});

describe('A10 · SSRF pela inscrição de Web Push', () => {
  const keys = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) };

  test('endpoints internos ou de terceiros são recusados', async () => {
    for (const endpoint of [
      'http://127.0.0.1:5432/',
      'https://169.254.169.254/latest/meta-data/',
      'https://db:5432/',
      'https://localhost/api/pets',
      'https://evil.example/collect',
      'https://fcm.googleapis.com.evil.example/x',
    ]) {
      const r = await ana.post('/api/push/inscricoes', { json: { endpoint, keys } });
      assert.equal(r.status, 400, endpoint);
    }
  });

  test('endpoint do FCM (Chrome/Android) é aceito', async () => {
    const r = await ana.post('/api/push/inscricoes', { json: { endpoint: 'https://fcm.googleapis.com/fcm/send/abc123', keys } });
    assert.equal(r.status, 201);
  });
});

describe('CSRF', () => {
  test('escrita vinda de outro site é recusada (Origin)', async () => {
    const r = await ana.post('/api/pets', { json: { nome: 'X', especie: 'cao' }, cabecalhos: { origin: 'https://site-malicioso.example' } });
    assert.equal(r.status, 403);
  });

  test('escrita com Sec-Fetch-Site: cross-site é recusada', async () => {
    const r = await ana.post('/api/pets', { json: { nome: 'X', especie: 'cao' }, cabecalhos: { 'sec-fetch-site': 'cross-site' } });
    assert.equal(r.status, 403);
  });

  test('formulário HTML de outro site (text/plain) não passa', async () => {
    const r = await ana.post('/api/pets', { corpo: 'nome=X&especie=cao', cabecalhos: { 'content-type': 'text/plain' } });
    assert.equal(r.status, 415);
  });

  test('o próprio front (mesma origem) consegue escrever', async () => {
    const r = await ana.post('/api/pets', { json: { nome: 'Ok', especie: 'cao' }, cabecalhos: { origin: URL_FRONT, 'sec-fetch-site': 'same-origin' } });
    assert.equal(r.status, 201);
  });

  test('leitura (GET) de outra origem não é bloqueada, mas o cookie SameSite=Strict não vai junto no navegador', async () => {
    const r = await anonimo.get('/api/public/adocoes', { cabecalhos: { origin: 'https://outro.example' } });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('access-control-allow-origin'), null, 'sem CORS liberado');
  });
});

describe('Limites (negação de serviço)', () => {
  test('JSON acima de 10 KB → 413', async () => {
    const r = await ana.post('/api/pets', { json: { nome: 'X', especie: 'cao', descricao: 'a'.repeat(11_000) } });
    assert.equal(r.status, 413);
  });

  test('JSON inválido → 400', async () => {
    const r = await ana.post('/api/pets', { corpo: '{"nome":', cabecalhos: { 'content-type': 'application/json' } });
    assert.equal(r.status, 400);
  });

  test('"Encontrei este pet" repetido pelo mesmo IP → 429 (evita spam de notificações)', async () => {
    const limitada = await subirApi({ LIMITE_LEITURA: '2' });
    try {
      const dona = await novaConta(limitada.base);
      const p = (await dona.post('/api/pets', { json: { nome: 'Rex', especie: 'cao' } })).dados;
      const { token } = (await dona.post(`/api/pets/${p.id}/coleiras`)).dados;
      const c = cliente(limitada.base);
      const status = [];
      for (let i = 0; i < 3; i++) status.push((await c.post(`/api/public/coleiras/${token}/leituras`, { json: {} })).status);
      assert.deepEqual(status, [201, 201, 429]);
      assert.equal(limitada.notificacoes.length, 2);
    } finally {
      await limitada.parar();
    }
  });

  test('limite geral por IP em toda a API → 429', async () => {
    const limitada = await subirApi({ LIMITE_GERAL: '5' });
    try {
      const c = cliente(limitada.base);
      const status = [];
      for (let i = 0; i < 6; i++) status.push((await c.get('/api/public/adocoes')).status);
      assert.equal(status.at(-1), 429);
    } finally {
      await limitada.parar();
    }
  });
});
