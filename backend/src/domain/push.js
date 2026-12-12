import { DadosInvalidos } from './erros.js';
import { objetoCom } from './validacao.js';

const HOSTS_PUSH = [
  /^fcm\.googleapis\.com$/u,
  /^updates\.push\.services\.mozilla\.com$/u,
  /^web\.push\.apple\.com$/u,
  /^[a-z0-9-]+\.notify\.windows\.com$/u,
];

const base64url = /^[A-Za-z0-9_-]+={0,2}$/u;

export function dadosInscricao(input) {
  objetoCom(input, ['endpoint', 'expirationTime', 'keys']);
  let url;
  try {
    url = new URL(input.endpoint);
  } catch {
    throw new DadosInvalidos('endpoint inválido.', { endpoint: 'formato' });
  }
  if (
    typeof input.endpoint !== 'string' || input.endpoint.length > 1000 ||
    url.protocol !== 'https:' || url.port !== '' || url.username || url.password ||
    !HOSTS_PUSH.some((regra) => regra.test(url.hostname))
  ) {
    throw new DadosInvalidos('endpoint não pertence a um serviço de push conhecido.', { endpoint: 'host' });
  }
  const keys = input.keys;
  if (!keys || typeof keys !== 'object' || Array.isArray(keys)) {
    throw new DadosInvalidos('Envie keys.p256dh e keys.auth.', { keys: 'obrigatório' });
  }
  objetoCom(keys, ['p256dh', 'auth']);
  for (const campo of ['p256dh', 'auth']) {
    const valor = keys[campo];
    if (typeof valor !== 'string' || valor.length < 16 || valor.length > 200 || !base64url.test(valor)) {
      throw new DadosInvalidos(`keys.${campo} inválida.`, { [`keys.${campo}`]: 'formato' });
    }
  }
  return { endpoint: url.href, p256dh: keys.p256dh, auth: keys.auth };
}
