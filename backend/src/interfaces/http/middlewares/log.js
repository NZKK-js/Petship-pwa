import { randomUUID } from 'node:crypto';

export function criarLogger(saida = process.stdout) {
  const escrever = (nivel, evento, dados) =>
    saida.write(`${JSON.stringify({ ts: new Date().toISOString(), nivel, evento, ...dados })}\n`);
  return {
    info: (evento, dados = {}) => escrever('info', evento, dados),
    erro: (evento, dados = {}) => escrever('erro', evento, dados),
  };
}

const TOKEN = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/giu;

export function logDeRequisicoes(logger) {
  return (req, res, next) => {
    const inicio = process.hrtime.bigint();
    req.id = randomUUID();
    res.set('X-Request-Id', req.id);
    res.on('finish', () => {
      logger.info('http', {
        id: req.id,
        metodo: req.method,
        caminho: req.originalUrl.split('?')[0].replace(TOKEN, ':id'),
        status: res.statusCode,
        ms: Number((process.hrtime.bigint() - inicio) / 1_000_000n),
        usuario: req.usuario?.id ?? null,
      });
    });
    next();
  };
}
