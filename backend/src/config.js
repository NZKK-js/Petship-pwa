export function lerConfig(env = process.env) {
  const producao = env.NODE_ENV === 'production';
  const urlPublica = (env.URL_PUBLICA ?? 'http://localhost:4200').replace(/\/+$/u, '');
  const numero = (valor, padrao) => (valor === undefined || valor === '' ? padrao : Number(valor));

  return {
    producao,
    porta: numero(env.PORT, 3000),
    host: env.HOST ?? '0.0.0.0',
    databaseUrl: env.DATABASE_URL || undefined,
    urlPublica,
    origensPermitidas: (env.ORIGENS_PERMITIDAS ?? urlPublica).split(',').map((o) => o.trim()).filter(Boolean),
    cookieSeguro: env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : producao,
    trustProxy: env.TRUST_PROXY === undefined ? false : /^\d+$/u.test(env.TRUST_PROXY) ? Number(env.TRUST_PROXY) : env.TRUST_PROXY === 'true',
    pastaFotos: env.UPLOAD_DIR ?? './uploads',
    vapid: {
      chavePublica: env.VAPID_PUBLIC_KEY || null,
      chavePrivada: env.VAPID_PRIVATE_KEY || null,
      assunto: env.VAPID_SUBJECT || 'mailto:contato@petship.app',
    },
    limites: {
      geral: numero(env.LIMITE_GERAL, 600),
      login: numero(env.LIMITE_LOGIN, 10),
      registro: numero(env.LIMITE_REGISTRO, 20),
      leitura: numero(env.LIMITE_LEITURA, 10),
    },
  };
}
