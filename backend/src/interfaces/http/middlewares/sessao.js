import { NaoAutenticado } from '../../../domain/erros.js';

export function configurarCookie({ seguro }) {
  const nome = seguro ? '__Host-petship_sessao' : 'petship_sessao';
  const opcoes = { httpOnly: true, sameSite: 'strict', secure: seguro, path: '/' };
  return {
    nome,
    gravar: (res, token, expiraEm) => res.cookie(nome, token, { ...opcoes, expires: expiraEm }),
    limpar: (res) => res.clearCookie(nome, opcoes),
    ler(req) {
      const cabecalho = req.get('cookie');
      if (!cabecalho || cabecalho.length > 4096) return null;
      for (const parte of cabecalho.split(';')) {
        const i = parte.indexOf('=');
        if (i > 0 && parte.slice(0, i).trim() === nome) return parte.slice(i + 1).trim();
      }
      return null;
    },
  };
}

export function carregarUsuario(auth, cookie) {
  return async (req, res, next) => {
    req.tokenSessao = cookie.ler(req);
    req.usuario = req.tokenSessao ? await auth.usuarioDaSessao(req.tokenSessao) : null;
    next();
  };
}

export function exigirLogin(req, res, next) {
  if (!req.usuario) throw new NaoAutenticado('Faça login para continuar.');
  next();
}
