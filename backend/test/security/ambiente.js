import { readFile, mkdtemp } from 'node:fs/promises';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { lerConfig } from '../../src/config.js';
import { montarAplicacao } from '../../src/composicao.js';

export const URL_FRONT = 'http://localhost:4200';
const DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgres://petship:petship@127.0.0.1:5432/petship_teste';

export async function zerarBanco() {
  const cliente = new pg.Client({ connectionString: DATABASE_URL });
  await cliente.connect();
  const ddl = await readFile(new URL('../../../db/init.sql', import.meta.url), 'utf8');
  await cliente.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await cliente.query(ddl);
  await cliente.end();
}

export async function consultar(sql, params = []) {
  const cliente = new pg.Client({ connectionString: DATABASE_URL });
  await cliente.connect();
  try {
    return (await cliente.query(sql, params)).rows;
  } finally {
    await cliente.end();
  }
}

export async function subirApi(env = {}) {
  const pasta = await mkdtemp(join(tmpdir(), 'petship-fotos-'));
  const config = lerConfig({
    NODE_ENV: 'test',
    DATABASE_URL,
    URL_PUBLICA: URL_FRONT,
    UPLOAD_DIR: pasta,
    LIMITE_GERAL: '100000',
    LIMITE_LOGIN: '100000',
    LIMITE_REGISTRO: '100000',
    LIMITE_LEITURA: '100000',
    ...env,
  });
  const notificacoes = [];
  const logs = [];
  const logger = { info: () => {}, erro: (evento, dados) => logs.push({ evento, ...dados }) };
  const { app, pool } = await montarAplicacao(config, {
    logger,
    notificador: { notificar: async (usuarioId, mensagem) => notificacoes.push({ usuarioId, ...mensagem }) },
  });
  const servidor = app.listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  const base = `http://127.0.0.1:${servidor.address().port}`;
  return {
    base,
    notificacoes,
    logs,
    async parar() {
      await new Promise((r) => servidor.close(r));
      await pool.end();
    },
  };
}

export function cliente(base) {
  let cookie = null;
  async function req(metodo, caminho, { json, corpo, cabecalhos = {}, semCookie = false } = {}) {
    const headers = { ...cabecalhos };
    if (cookie && !semCookie) headers.cookie = cookie;
    let body = corpo;
    if (json !== undefined) {
      headers['content-type'] = 'application/json';
      body = JSON.stringify(json);
    }
    const res = await fetch(base + caminho, { method: metodo, headers, body, redirect: 'manual' });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      const valor = setCookie.split(';')[0];
      cookie = valor.endsWith('=') ? null : valor;
    }
    const tipo = res.headers.get('content-type') ?? '';
    const dados = tipo.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
    return { status: res.status, headers: res.headers, dados, setCookie };
  }
  return {
    get cookie() {
      return cookie;
    },
    set cookie(v) {
      cookie = v;
    },
    get: (c, o) => req('GET', c, o),
    post: (c, o) => req('POST', c, o),
    put: (c, o) => req('PUT', c, o),
    patch: (c, o) => req('PATCH', c, o),
    delete: (c, o) => req('DELETE', c, o),
  };
}

let contador = 0;
export async function novaConta(base, { tipo = 'tutor', senha = 'senha-forte-123' } = {}) {
  const c = cliente(base);
  const email = `pessoa${++contador}.${Date.now()}@teste.com`;
  const r = await c.post('/api/auth/registro', { json: { nome: `Pessoa ${contador}`, email, senha, tipo } });
  if (r.status !== 201) throw new Error(`registro falhou: ${JSON.stringify(r.dados)}`);
  return Object.assign(c, { email, senha, usuario: r.dados });
}

export const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

export function multipart(campos, arquivo) {
  const form = new FormData();
  for (const [k, v] of Object.entries(campos)) form.append(k, v);
  if (arquivo) form.append('foto', new Blob([arquivo.conteudo], { type: arquivo.tipo }), arquivo.nome);
  return form;
}
