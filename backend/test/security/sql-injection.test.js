import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { cliente, consultar, novaConta, subirApi, zerarBanco } from './ambiente.js';

export const PAYLOADS = {
  'bypass de login': ["' OR '1'='1", "' OR 1=1--", "admin'--", "' OR ''='", '") OR ("1"="1', "' OR 'x'='x'/*"],
  'UNION': ["' UNION SELECT NULL--", "' UNION SELECT email, senha_hash FROM usuarios--", "1 UNION ALL SELECT token_hash FROM sessoes"],
  'stacked queries': ["'; DROP TABLE pets;--", "1; UPDATE usuarios SET tipo='ong'--", "'; INSERT INTO usuarios(nome) VALUES('x');--"],
  'time-based': ["'||pg_sleep(3)--", "' AND 1=(SELECT 1 FROM pg_sleep(3))--", "1) OR pg_sleep(3)--", "';SELECT pg_sleep(3);--"],
  'error-based': ["' AND 1=CAST((SELECT version()) AS int)--", "'::int", "' AND 1=CAST((SELECT senha_hash FROM usuarios LIMIT 1) AS int)--"],
  'out-of-band': ["'; COPY (SELECT '') TO PROGRAM 'id'--", "'; SELECT pg_read_file('/etc/passwd')--"],
  'codificação e aspas': ["\\' OR 1=1--", 'ʼ OR 1=1--', '$$ OR 1=1 $$', "%27%20OR%201%3D1", "' OR 1=1\u0000"],
};
const TODOS = Object.values(PAYLOADS).flat();
const ATRASO_MAXIMO_MS = 2500;

let api, ana, bruno, anonimo, pet, token, alerta, animalOng;
const contagem = { requisicoes: 0 };

async function medir(promessa) {
  const inicio = Date.now();
  const r = await promessa;
  contagem.requisicoes++;
  return { ...r, ms: Date.now() - inicio };
}

function seguro(r, contexto) {
  assert.notEqual(r.status, 500, `500 em ${contexto}`);
  assert.ok(r.ms < ATRASO_MAXIMO_MS, `${r.ms} ms em ${contexto}: possível pg_sleep executado`);
  const corpo = Buffer.isBuffer(r.dados) || r.status < 400 ? '' : JSON.stringify(r.dados);
  for (const vazamento of ['syntax error', 'PostgreSQL', 'pg_', '$argon2', 'SELECT ', 'relation "']) {
    assert.ok(!corpo.includes(vazamento), `resposta vazou "${vazamento}" em ${contexto}`);
  }
}

const estado = async () => ({
  usuarios: (await consultar('SELECT count(*)::int AS n FROM usuarios'))[0].n,
  ongs: (await consultar("SELECT count(*)::int AS n FROM usuarios WHERE tipo = 'ong'"))[0].n,
  tabelas: (await consultar("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname = 'public'"))[0].n,
});

let estadoInicial;

before(async () => {
  await zerarBanco();
  api = await subirApi();
  ana = await novaConta(api.base);
  bruno = await novaConta(api.base);
  const ong = await novaConta(api.base, { tipo: 'ong' });
  anonimo = cliente(api.base);
  pet = (await ana.post('/api/pets', { json: { nome: 'Rex', especie: 'cao' } })).dados;
  token = (await ana.post(`/api/pets/${pet.id}/coleiras`)).dados.token;
  alerta = (await ana.post(`/api/pets/${pet.id}/alertas`, { json: { lat: -19.75, lng: -47.93 } })).dados;
  animalOng = (await ong.post('/api/pets', { json: { nome: 'Mel', especie: 'gato', disponivelAdocao: true } })).dados;
  estadoInicial = await estado();
});

after(async () => {
  console.log(`  ${contagem.requisicoes} requisições maliciosas enviadas`);
  await api.parar();
});

describe('SQL injection · login e cadastro', () => {
  for (const [categoria, lista] of Object.entries(PAYLOADS)) {
    test(`login (${categoria}) nunca autentica`, async () => {
      for (const p of lista) {
        for (const json of [
          { email: p, senha: p },
          { email: ana.email, senha: p },
          { email: `${ana.email}${p}`, senha: 'x' },
          { email: `a${p}@b.com`, senha: 'x' },
        ]) {
          const r = await medir(anonimo.post('/api/auth/login', { json }));
          seguro(r, `login ${JSON.stringify(json)}`);
          assert.ok([400, 401].includes(r.status), `login aceitou ${JSON.stringify(json)}`);
        }
      }
    });
  }

  test('cadastro com payload no nome guarda o texto exato e não altera outras contas', async () => {
    for (const p of TODOS) {
      const c = cliente(api.base);
      const r = await medir(c.post('/api/auth/registro', { json: { nome: `Eva ${p}`.slice(0, 80), email: `eva${contagem.requisicoes}@t.com`, senha: '12345678' } }));
      seguro(r, `registro ${p}`);
      if (r.status === 201) assert.equal(r.dados.nome, `Eva ${p}`.slice(0, 80).trim());
      else assert.equal(r.status, 400);
    }
    assert.equal((await estado()).ongs, estadoInicial.ongs, 'nenhum UPDATE ... tipo = ong foi executado');
  });
});

describe('SQL injection · parâmetros de rota e query string', () => {
  const rotas = (p) => {
    const e = encodeURIComponent(p);
    return [
      [ana, 'get', `/api/pets/${e}`],
      [ana, 'get', `/api/pets?page=${e}`],
      [ana, 'get', `/api/pets/${e}/leituras`],
      [ana, 'get', `/api/pets/${pet.id}/leituras?page=${e}`],
      [ana, 'get', `/api/pets/${e}/coleira/qr.png`],
      [ana, 'put', `/api/pets/${e}`],
      [ana, 'delete', `/api/pets/${e}`],
      [ana, 'post', `/api/pets/${e}/coleiras`],
      [ana, 'patch', `/api/alertas/${e}`],
      [bruno, 'post', `/api/adocoes/${e}/solicitacoes`],
      [anonimo, 'get', `/api/public/coleiras/${e}`],
      [anonimo, 'post', `/api/public/coleiras/${e}/leituras`],
      [anonimo, 'get', `/api/public/adocoes?especie=${e}`],
      [anonimo, 'get', `/api/public/adocoes?page=${e}`],
      [anonimo, 'get', `/api/public/alertas?lat=${e}&lng=-47.93`],
      [anonimo, 'get', `/api/public/alertas?lat=-19.75&lng=${e}`],
      [anonimo, 'get', `/api/public/alertas?lat=-19.75&lng=-47.93&raioKm=${e}`],
      [anonimo, 'get', `/api/fotos/${e}`],
    ];
  };

  for (const [categoria, lista] of Object.entries(PAYLOADS)) {
    test(`${categoria}: 18 entradas × ${lista.length} payloads → só 4xx`, async () => {
      for (const p of lista) {
        for (const [c, metodo, caminho] of rotas(p)) {
          const opcoes = metodo === 'get' || metodo === 'delete' ? {} : { json: metodo === 'patch' ? { status: 'encontrado' } : {} };
          const r = await medir(c[metodo](caminho, opcoes));
          seguro(r, `${metodo.toUpperCase()} ${caminho}`);
          assert.ok(r.status >= 400 && r.status < 500, `${r.status} em ${metodo.toUpperCase()} ${caminho}`);
        }
      }
    });
  }
});

describe('SQL injection · campos de texto gravados (segunda ordem)', () => {
  test('payloads em todos os campos gravados voltam idênticos e não quebram as listagens', async () => {
    for (const p of TODOS.filter((x) => !x.includes('\u0000'))) {
      const nome = p.slice(0, 60);
      const criado = await medir(ana.post('/api/pets', { json: { nome, especie: 'cao', descricao: p } }));
      seguro(criado, `cadastro do pet ${p}`);
      assert.equal(criado.status, 201);
      assert.equal(criado.dados.nome, nome.trim());

      const editado = await medir(ana.put(`/api/pets/${criado.dados.id}`, { json: { nome, especie: 'gato', descricao: `${p} editado` } }));
      seguro(editado, `edição ${p}`);
      assert.equal(editado.dados.descricao, `${p} editado`.trim());

      const { token: t } = (await ana.post(`/api/pets/${criado.dados.id}/coleiras`)).dados;
      seguro(await medir(ana.post(`/api/pets/${criado.dados.id}/alertas`, { json: { lat: -19.75, lng: -47.93, descricao: p } })), 'alerta');
      const leitura = await medir(anonimo.post(`/api/public/coleiras/${t}/leituras`, { json: { mensagem: p, contato: p.slice(0, 120) } }));
      seguro(leitura, `leitura ${p}`);
      assert.equal(leitura.status, 201);
      const [l] = (await ana.get(`/api/pets/${criado.dados.id}/leituras`)).dados;
      assert.equal(l.mensagem, p.trim());

      seguro(await medir(bruno.post(`/api/adocoes/${animalOng.id}/solicitacoes`, { json: { mensagem: p } })), 'adoção');
    }
    for (const [c, caminho] of [
      [ana, '/api/pets'],
      [anonimo, '/api/public/alertas?lat=-19.75&lng=-47.93&raioKm=20'],
      [anonimo, '/api/public/adocoes'],
      [anonimo, `/api/public/coleiras/${token}`],
    ]) {
      const r = await medir(c.get(caminho));
      seguro(r, caminho);
      assert.equal(r.status, 200);
    }
  });
});

describe('SQL injection · cabeçalhos e cookie', () => {
  test('payloads no cookie de sessão e no X-Forwarded-For não causam erro nem autenticam', async () => {
    for (const p of TODOS.filter((x) => /^[\x20-\x7e]*$/u.test(x))) {
      const r = await medir(anonimo.get('/api/pets', { cabecalhos: { cookie: `petship_sessao=${encodeURIComponent(p)}`, 'x-forwarded-for': p } }));
      seguro(r, `cookie ${p}`);
      assert.equal(r.status, 401);
    }
  });
});

describe('SQL injection · blind (verdadeiro × falso)', () => {
  test('condições verdadeira e falsa produzem exatamente a mesma resposta', async () => {
    const pares = [
      ["' AND '1'='1", "' AND '1'='2"],
      [' AND 1=1--', ' AND 1=2--'],
      ["' OR 1=1--", "' OR 1=2--"],
    ];
    for (const [v, f] of pares) {
      for (const montar of [
        (x) => anonimo.get(`/api/public/coleiras/${token}${encodeURIComponent(x)}`),
        (x) => anonimo.get(`/api/public/adocoes?especie=cao${encodeURIComponent(x)}`),
        (x) => anonimo.post('/api/auth/login', { json: { email: `${ana.email}${x}`, senha: 'x' } }),
        (x) => ana.get(`/api/pets/${pet.id}${encodeURIComponent(x)}`),
      ]) {
        const [rv, rf] = await Promise.all([medir(montar(v)), medir(montar(f))]);
        assert.equal(rv.status, rf.status);
        assert.deepEqual(rv.dados, rf.dados);
      }
    }
  });
});

describe('SQL injection · integridade final', () => {
  test('nenhuma tabela apagada, nenhum papel alterado, alerta e coleira originais intactos', async () => {
    const final = await estado();
    assert.equal(final.tabelas, estadoInicial.tabelas);
    assert.equal(final.ongs, estadoInicial.ongs);
    assert.equal((await anonimo.get(`/api/public/coleiras/${token}`)).dados.nome, 'Rex');
    assert.equal((await ana.get(`/api/pets/${pet.id}`)).dados.alertaAtivo.id, alerta.id);
  });
});
