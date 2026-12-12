import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';

const MUTACOES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function cabecalhosDeSeguranca() {
  return helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"], baseUri: ["'none'"], formAction: ["'none'"] },
    },
    crossOriginResourcePolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'no-referrer' },
  });
}

export function verificarOrigem(origensPermitidas) {
  const permitidas = new Set(origensPermitidas);
  return (req, res, next) => {
    if (!MUTACOES.has(req.method)) return next();
    const origem = req.get('origin');
    const site = req.get('sec-fetch-site');
    if ((origem && !permitidas.has(origem)) || site === 'cross-site') {
      return res.status(403).json({ erro: { codigo: 'ORIGEM_NAO_PERMITIDA', mensagem: 'Origem não permitida.' } });
    }
    next();
  };
}

export function exigirTipoDeConteudo(req, res, next) {
  const temCorpo = Number(req.get('content-length') ?? 0) > 0 || req.get('transfer-encoding');
  if (!MUTACOES.has(req.method) || !temCorpo) return next();
  if (req.is('application/json') || req.is('multipart/form-data')) return next();
  res.status(415).json({ erro: { codigo: 'TIPO_NAO_SUPORTADO', mensagem: 'Use application/json.' } });
}

export function semCache(req, res, next) {
  res.set('Cache-Control', 'no-store');
  next();
}

export function cacheRevalidado(req, res, next) {
  res.set('Cache-Control', 'no-cache');
  next();
}

function limitador({ janelaMs, limite, mensagem, ...resto }) {
  return rateLimit({
    windowMs: janelaMs,
    limit: limite,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ erro: { codigo: 'MUITAS_REQUISICOES', mensagem } }),
    ...resto,
  });
}

export function criarLimitadores(limites) {
  return {
    geral: limitador({ janelaMs: 15 * 60_000, limite: limites.geral, mensagem: 'Muitas requisições. Tente de novo em alguns minutos.' }),
    login: limitador({
      janelaMs: 15 * 60_000,
      limite: limites.login,
      skipSuccessfulRequests: true,
      mensagem: 'Muitas tentativas de login. Aguarde 15 minutos.',
    }),
    registro: limitador({ janelaMs: 60 * 60_000, limite: limites.registro, mensagem: 'Muitos cadastros deste endereço. Tente mais tarde.' }),
    leitura: limitador({ janelaMs: 10 * 60_000, limite: limites.leitura, mensagem: 'Você já avisou o tutor. Aguarde alguns minutos.' }),
  };
}
