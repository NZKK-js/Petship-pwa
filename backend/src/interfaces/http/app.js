import express from 'express';
import { tratarErros, rotaNaoEncontrada } from './middlewares/erros.js';
import { logDeRequisicoes } from './middlewares/log.js';
import {
  cabecalhosDeSeguranca,
  cacheRevalidado,
  criarLimitadores,
  exigirTipoDeConteudo,
  semCache,
  verificarOrigem,
} from './middlewares/seguranca.js';
import { carregarUsuario, configurarCookie } from './middlewares/sessao.js';
import { rotasAuth } from './rotas/auth.js';
import { rotasAdocoes, rotasAlertas, rotasPets, rotasPush } from './rotas/pets.js';
import { rotasFotos, rotasPublicas } from './rotas/publico.js';

export function criarApp({ casos, fotos, saude, logger, config }) {
  const app = express();
  const cookie = configurarCookie({ seguro: config.cookieSeguro });
  const limitadores = criarLimitadores(config.limites);

  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.set('query parser', 'simple');

  app.use(cabecalhosDeSeguranca());
  app.use(logDeRequisicoes(logger));

  const verificarSaude = async (req, res) => {
    try {
      await saude();
      res.set('Cache-Control', 'no-store').json({ status: 'ok' });
    } catch {
      res.status(503).set('Cache-Control', 'no-store').json({ status: 'indisponivel' });
    }
  };
  app.get(['/health', '/api/health'], verificarSaude);

  // middlewares da API
  app.use('/api', limitadores.geral);
  app.use('/api', verificarOrigem(config.origensPermitidas));
  app.use('/api', exigirTipoDeConteudo);
  app.use('/api', express.json({ limit: '10kb', strict: true }));
  app.use('/api', carregarUsuario(casos.auth, cookie));

  // rotas
  app.use('/api/fotos', rotasFotos({ fotos }));
  app.use('/api/public', cacheRevalidado, rotasPublicas({ ...casos, limitadores }));
  app.use('/api/push', semCache, rotasPush(casos));
  app.use('/api/auth', semCache, rotasAuth({ auth: casos.auth, cookie, limitadores }));
  app.use('/api/pets', semCache, rotasPets(casos));
  app.use('/api/alertas', semCache, rotasAlertas(casos));
  app.use('/api/adocoes', semCache, rotasAdocoes(casos));

  app.use(rotaNaoEncontrada);
  app.use(tratarErros(logger));
  return app;
}
