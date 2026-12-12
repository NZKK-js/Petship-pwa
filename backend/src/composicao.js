import { casosDeUsoAdocoes } from './application/adocoes.js';
import { casosDeUsoAlertas } from './application/alertas.js';
import { casosDeUsoAuth } from './application/auth.js';
import { casosDeUsoColeiras } from './application/coleiras.js';
import { casosDeUsoPets } from './application/pets.js';
import { casosDeUsoPush } from './application/push.js';
import { armazenamentoFotosEmDisco } from './infrastructure/arquivos/fotos-disco.js';
import { geradorQr } from './infrastructure/arquivos/gerador-qr.js';
import { criarPool } from './infrastructure/postgres/pool.js';
import {
  repositorioAlertas,
  repositorioColeiras,
  repositorioInscricoesPush,
  repositorioLeituras,
  repositorioPets,
  repositorioSessoes,
  repositorioSolicitacoes,
  repositorioUsuarios,
} from './infrastructure/postgres/repositorios.js';
import { notificadorWebPush } from './infrastructure/push/notificador-web-push.js';
import { servicoSenhasArgon2 } from './infrastructure/seguranca/senhas-argon2.js';
import { servicoTokens } from './infrastructure/seguranca/tokens.js';
import { criarApp } from './interfaces/http/app.js';
import { criarLogger } from './interfaces/http/middlewares/log.js';

export async function montarAplicacao(config, { logger = criarLogger(), notificador } = {}) {
  const pool = criarPool(config.databaseUrl);
  const fotos = await armazenamentoFotosEmDisco(config.pastaFotos);

  // repositórios
  const pets = repositorioPets(pool);
  const coleiras = repositorioColeiras(pool);
  const inscricoes = repositorioInscricoesPush(pool);

  // casos de uso
  const casos = {
    auth: casosDeUsoAuth({
      usuarios: repositorioUsuarios(pool),
      sessoes: repositorioSessoes(pool),
      senhas: servicoSenhasArgon2(),
      tokens: servicoTokens(),
    }),
    pets: casosDeUsoPets({ pets, coleiras, fotos }),
    coleiras: casosDeUsoColeiras({
      pets,
      coleiras,
      leituras: repositorioLeituras(pool),
      qr: geradorQr(),
      notificador: notificador ?? notificadorWebPush({ inscricoes, ...config.vapid }),
      urlPublica: config.urlPublica,
      registrarFalha: (erro) => logger.erro('push_falhou', { mensagem: erro.message }),
    }),
    alertas: casosDeUsoAlertas({ pets, alertas: repositorioAlertas(pool) }),
    adocoes: casosDeUsoAdocoes({ pets, solicitacoes: repositorioSolicitacoes(pool) }),
    push: casosDeUsoPush({ inscricoes, chavePublica: config.vapid.chavePublica }),
  };

  const app = criarApp({ casos, fotos, saude: () => pool.query('SELECT 1'), logger, config });
  return { app, pool };
}
