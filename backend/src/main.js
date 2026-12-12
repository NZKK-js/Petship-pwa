import { lerConfig } from './config.js';
import { montarAplicacao } from './composicao.js';
import { gerarChavesVapid } from './infrastructure/push/notificador-web-push.js';
import { criarLogger } from './interfaces/http/middlewares/log.js';

const logger = criarLogger();
const config = lerConfig();

if (!config.vapid.chavePublica || !config.vapid.chavePrivada) {
  if (config.producao) {
    logger.erro('vapid_ausente', { mensagem: 'Defina VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY. Push desativado.' });
  } else {
    const chaves = gerarChavesVapid();
    config.vapid.chavePublica = chaves.publicKey;
    config.vapid.chavePrivada = chaves.privateKey;
    logger.info('vapid_temporario', { mensagem: 'Chaves VAPID temporárias geradas. Use npm run vapid para fixá-las no .env.' });
  }
}

const { app, pool } = await montarAplicacao(config, { logger });

const servidor = app.listen(config.porta, config.host, () => {
  logger.info('api_iniciada', { porta: config.porta, urlPublica: config.urlPublica });
});
servidor.requestTimeout = 15_000;
servidor.headersTimeout = 10_000;

for (const sinal of ['SIGTERM', 'SIGINT']) {
  process.once(sinal, () => {
    servidor.close(() => pool.end().finally(() => process.exit(0)));
  });
}
