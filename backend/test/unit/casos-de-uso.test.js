import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, test } from 'node:test';
import { casosDeUsoAuth } from '../../src/application/auth.js';
import { casosDeUsoColeiras } from '../../src/application/coleiras.js';
import { casosDeUsoPets } from '../../src/application/pets.js';
import { Conflito, NaoAutenticado, NaoEncontrado } from '../../src/domain/erros.js';
import { servicoTokens } from '../../src/infrastructure/seguranca/tokens.js';

function senhasFalsas() {
  const chamadas = [];
  return {
    chamadas,
    gerarHash: async (s) => `hash:${s}`,
    verificar: async (hash, s) => {
      chamadas.push(hash);
      return hash === `hash:${s}`;
    },
  };
}

function memoriaAuth() {
  const usuarios = new Map();
  const sessoes = new Map();
  return {
    usuarios: {
      buscarPorEmail: async (email) => [...usuarios.values()].find((u) => u.email === email) ?? null,
      criar: async (d) => {
        const u = { id: randomUUID(), ...d };
        usuarios.set(u.id, u);
        return u;
      },
    },
    sessoes: {
      guardadas: sessoes,
      criar: async (s) => sessoes.set(s.hash.toString('hex'), s),
      buscarUsuario: async (hash) => {
        const s = sessoes.get(hash.toString('hex'));
        return s ? usuarios.get(s.usuarioId) : null;
      },
      remover: async (hash) => sessoes.delete(hash.toString('hex')),
    },
  };
}

describe('auth', () => {
  test('o repositório recebe só o hash do token, nunca o token', async () => {
    const mem = memoriaAuth();
    const auth = casosDeUsoAuth({ ...mem, senhas: senhasFalsas(), tokens: servicoTokens() });
    const { token } = await auth.registrar({ nome: 'Ana', email: 'ana@x.com', senha: '12345678' });
    const [chave] = mem.sessoes.guardadas.keys();
    assert.notEqual(chave, token);
    assert.equal(chave.length, 64);
    assert.equal((await auth.usuarioDaSessao(token)).email, 'ana@x.com');
  });

  test('e-mail inexistente também verifica uma senha (tempo de resposta igual) e dá a mesma mensagem', async () => {
    const mem = memoriaAuth();
    const senhas = senhasFalsas();
    const auth = casosDeUsoAuth({ ...mem, senhas, tokens: servicoTokens() });
    await auth.registrar({ nome: 'Ana', email: 'ana@x.com', senha: '12345678' });

    const e1 = await auth.entrar({ email: 'ninguem@x.com', senha: 'qualquer1' }).catch((e) => e);
    const e2 = await auth.entrar({ email: 'ana@x.com', senha: 'errada123' }).catch((e) => e);
    assert.ok(e1 instanceof NaoAutenticado && e2 instanceof NaoAutenticado);
    assert.equal(e1.message, e2.message);
    assert.equal(senhas.chamadas.length, 2);
  });

  test('sair revoga a sessão', async () => {
    const mem = memoriaAuth();
    const auth = casosDeUsoAuth({ ...mem, senhas: senhasFalsas(), tokens: servicoTokens() });
    const { token } = await auth.registrar({ nome: 'Ana', email: 'ana@x.com', senha: '12345678' });
    await auth.sair(token);
    assert.equal(await auth.usuarioDaSessao(token), null);
  });

  test('e-mail repetido dá conflito', async () => {
    const mem = memoriaAuth();
    const auth = casosDeUsoAuth({ ...mem, senhas: senhasFalsas(), tokens: servicoTokens() });
    await auth.registrar({ nome: 'Ana', email: 'ana@x.com', senha: '12345678' });
    await assert.rejects(auth.registrar({ nome: 'Ana 2', email: 'ana@x.com', senha: '12345678' }), Conflito);
  });
});

function memoriaPets() {
  const pets = new Map();
  const coleiras = [];
  return {
    pets: {
      buscarDoResponsavel: async (id, r) => (pets.get(id)?.responsavelId === r ? pets.get(id) : null),
      criar: async (d) => {
        const p = { id: randomUUID(), ...d };
        pets.set(p.id, p);
        return p;
      },
      listarDoResponsavel: async (r) => [...pets.values()].filter((p) => p.responsavelId === r),
    },
    coleiras: {
      substituir: async (petId) => {
        coleiras.filter((c) => c.petId === petId).forEach((c) => (c.ativa = false));
        const c = { petId, token: randomUUID(), ativa: true, id: randomUUID() };
        coleiras.push(c);
        return { token: c.token };
      },
      buscarAtivaDoPet: async (petId) => coleiras.find((c) => c.petId === petId && c.ativa) ?? null,
      buscarAtivaPorToken: async (token) => {
        const c = coleiras.find((x) => x.token === token && x.ativa);
        return c ? { coleiraId: c.id, pet: pets.get(c.petId), alerta: null } : null;
      },
    },
  };
}

describe('acesso por objeto (IDOR)', () => {
  const ana = { id: randomUUID(), tipo: 'tutor' };
  const bruno = { id: randomUUID(), tipo: 'tutor' };

  test('outra pessoa recebe 404 ao acessar o pet, a coleira, o QR e as leituras', async () => {
    const mem = memoriaPets();
    const pets = casosDeUsoPets({ ...mem, fotos: {} });
    const coleiras = casosDeUsoColeiras({
      ...mem,
      leituras: { listarDoPet: async () => [] },
      qr: { png: async () => Buffer.from('') },
      notificador: { notificar: async () => {} },
      urlPublica: 'http://x',
    });
    const pet = await pets.cadastrar(ana, { nome: 'Rex', especie: 'cao' });

    await assert.rejects(pets.detalhar(bruno, pet.id), NaoEncontrado);
    await assert.rejects(coleiras.gerar(bruno, pet.id), NaoEncontrado);
    await assert.rejects(coleiras.qrPng(bruno, pet.id), NaoEncontrado);
    await assert.rejects(coleiras.listarLeituras(bruno, pet.id), NaoEncontrado);
    await assert.rejects(pets.detalhar(ana, 'nao-e-uuid'), NaoEncontrado);
    assert.equal((await pets.detalhar(ana, pet.id)).nome, 'Rex');
  });

  test('gerar outra coleira desativa o QR antigo', async () => {
    const mem = memoriaPets();
    const pets = casosDeUsoPets({ ...mem, fotos: {} });
    const coleiras = casosDeUsoColeiras({
      ...mem,
      leituras: {},
      qr: {},
      notificador: { notificar: async () => {} },
      urlPublica: 'http://x',
    });
    const pet = await pets.cadastrar(ana, { nome: 'Rex', especie: 'cao' });
    const antiga = await coleiras.gerar(ana, pet.id);
    const nova = await coleiras.gerar(ana, pet.id);
    await assert.rejects(coleiras.verPublico(antiga.token), NaoEncontrado);
    assert.equal((await coleiras.verPublico(nova.token)).nome, 'Rex');
  });

  test('a leitura é registrada mesmo se o push falhar', async () => {
    const mem = memoriaPets();
    const falhas = [];
    const pets = casosDeUsoPets({ ...mem, fotos: {} });
    const coleiras = casosDeUsoColeiras({
      ...mem,
      leituras: { criar: async () => ({ id: 'l1', criadaEm: new Date() }) },
      qr: {},
      notificador: { notificar: async () => Promise.reject(new Error('push fora do ar')) },
      urlPublica: 'http://x',
      registrarFalha: (e) => falhas.push(e.message),
    });
    const pet = await pets.cadastrar(ana, { nome: 'Rex', especie: 'cao' });
    const { token } = await coleiras.gerar(ana, pet.id);
    assert.equal((await coleiras.registrarLeitura(token, {})).id, 'l1');
    await new Promise((r) => setImmediate(r));
    assert.deepEqual(falhas, ['push fora do ar']);
  });
});
