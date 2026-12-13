import { readFile } from 'node:fs/promises';

const BASE = process.argv[2] ?? 'http://localhost:4200';
const SENHA = 'petship-demo-2026';
const UBERABA = { lat: -19.7483, lng: -47.9319 };

async function conta(nome, email, tipo) {
  const r = await fetch(`${BASE}/api/auth/registro`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ nome, email, senha: SENHA, tipo }),
  });
  if (r.status !== 201) throw new Error(`${email}: ${r.status} ${await r.text()}`);
  const cookie = r.headers.get('set-cookie').split(';')[0];
  const chamar = async (metodo, caminho, corpo) => {
    const ehForm = corpo instanceof FormData;
    const res = await fetch(BASE + caminho, {
      method: metodo,
      headers: { cookie, ...(corpo && !ehForm ? { 'content-type': 'application/json' } : {}) },
      body: corpo ? (ehForm ? corpo : JSON.stringify(corpo)) : undefined,
    });
    if (!res.ok) throw new Error(`${metodo} ${caminho}: ${res.status} ${await res.text()}`);
    return res.status === 204 ? null : res.json();
  };
  return { chamar };
}

async function pet(c, dados, foto) {
  const form = new FormData();
  for (const [k, v] of Object.entries(dados)) form.append(k, String(v));
  const bytes = await readFile(new URL(`./fotos-demo/${foto}`, import.meta.url));
  form.append('foto', new Blob([bytes], { type: 'image/jpeg' }), foto);
  return c.chamar('POST', '/api/pets', form);
}

const leitura = (token, dados) =>
  fetch(`${BASE}/api/public/coleiras/${token}/leituras`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(dados),
  });

const ana = await conta('Ana Souza', 'ana@petship.dev', 'tutor');
const caramelo = await pet(ana, { nome: 'Caramelo', especie: 'cao', porte: 'medio', descricao: 'Vira-lata caramelo, muito dócil. Coleira verde.' }, 'caramelo.jpg');
const mia = await pet(ana, { nome: 'Mia', especie: 'gato', porte: 'pequeno', descricao: 'Gata cinza rajada, olhos verdes.' }, 'mia.jpg');
const { token: tokenCaramelo } = await ana.chamar('POST', `/api/pets/${caramelo.id}/coleiras`);
await ana.chamar('POST', `/api/pets/${mia.id}/coleiras`);
await ana.chamar('POST', `/api/pets/${caramelo.id}/alertas`, { ...UBERABA, descricao: 'Fugiu na Av. Leopoldino de Oliveira por causa dos fogos, sábado à noite.' });
await leitura(tokenCaramelo, { lat: -19.7531, lng: -47.9402, mensagem: 'Vi ele perto da praça, estava assustado.' });
await leitura(tokenCaramelo, { lat: -19.7511, lng: -47.9371, mensagem: 'Está comigo na padaria da esquina, pode vir buscar!', contato: '(34) 99999-0000' });

const bruno = await conta('Bruno Lima', 'bruno@petship.dev', 'tutor');
const thor = await pet(bruno, { nome: 'Thor', especie: 'cao', porte: 'grande', descricao: 'Preto, orelhas caídas, muito tranquilo.' }, 'thor.jpg');
await bruno.chamar('POST', `/api/pets/${thor.id}/coleiras`);
await bruno.chamar('POST', `/api/pets/${thor.id}/alertas`, { lat: -19.7655, lng: -47.9466, descricao: 'Saiu pelo portão no bairro Abadia.' });

const ong = await conta('ONG Patinhas Uberaba', 'contato@patinhas.dev', 'ong');
const pipoca = await pet(ong, { nome: 'Pipoca', especie: 'cao', porte: 'pequeno', descricao: 'Filhote brincalhão, vacinado e vermifugado.', disponivelAdocao: true }, 'pipoca.jpg');
await pet(ong, { nome: 'Luna', especie: 'gato', porte: 'pequeno', descricao: 'Gata preta tranquila, castrada.', disponivelAdocao: true }, 'luna.jpg');
await pet(ong, { nome: 'Bento', especie: 'cao', porte: 'grande', descricao: 'Adulto calmo, ótimo com crianças.', disponivelAdocao: true }, 'bento.jpg');
await bruno.chamar('POST', `/api/adocoes/${pipoca.id}/solicitacoes`, { mensagem: 'Tenho quintal grande e já tive cachorro.' });

console.log(JSON.stringify({ senha: SENHA, contas: ['ana@petship.dev', 'bruno@petship.dev', 'contato@patinhas.dev'], tokenCaramelo }));
