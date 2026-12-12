import multer from 'multer';
import { Conflito, DadosInvalidos, NaoAutenticado, NaoEncontrado, Proibido } from '../../../domain/erros.js';

const MAPA = [
  [DadosInvalidos, 400, 'VALIDACAO'],
  [NaoAutenticado, 401, 'NAO_AUTENTICADO'],
  [Proibido, 403, 'PROIBIDO'],
  [NaoEncontrado, 404, 'NAO_ENCONTRADO'],
  [Conflito, 409, 'CONFLITO'],
];

const enviar = (res, status, codigo, mensagem, campos) =>
  res.status(status).json({ erro: { codigo, mensagem, ...(campos ? { campos } : {}) } });

export function rotaNaoEncontrada(req, res) {
  enviar(res, 404, 'NAO_ENCONTRADO', 'Rota não encontrada.');
}

export function tratarErros(logger) {
  return (erro, req, res, next) => {
    for (const [Classe, status, codigo] of MAPA) {
      if (erro instanceof Classe) return enviar(res, status, codigo, erro.message, erro.campos);
    }
    if (erro instanceof multer.MulterError) {
      if (erro.code === 'LIMIT_FILE_SIZE') return enviar(res, 413, 'ARQUIVO_GRANDE', 'A foto deve ter até 5 MB.');
      return enviar(res, 400, 'UPLOAD_INVALIDO', 'Envie apenas o campo "foto" com uma imagem.');
    }
    if (erro.type === 'entity.too.large') return enviar(res, 413, 'CORPO_GRANDE', 'Corpo da requisição muito grande.');
    if (erro.type === 'entity.parse.failed') return enviar(res, 400, 'JSON_INVALIDO', 'JSON inválido.');
    if (erro.type === 'encoding.unsupported' || erro.type === 'charset.unsupported') {
      return enviar(res, 415, 'TIPO_NAO_SUPORTADO', 'Use JSON em UTF-8.');
    }
    logger.erro('erro_interno', { metodo: req.method, rota: req.route?.path ?? null, mensagem: erro.message });
    return enviar(res, 500, 'ERRO_INTERNO', 'Erro interno. Tente novamente.');
  };
}
