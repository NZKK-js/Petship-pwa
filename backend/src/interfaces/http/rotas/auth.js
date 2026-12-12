import { Router } from 'express';
import { exigirLogin } from '../middlewares/sessao.js';

export function rotasAuth({ auth, cookie, limitadores }) {
  const rotas = Router();

  rotas.post('/registro', limitadores.registro, async (req, res) => {
    const { usuario, token, expiraEm } = await auth.registrar(req.body);
    cookie.gravar(res, token, expiraEm);
    res.status(201).json(usuario);
  });

  rotas.post('/login', limitadores.login, async (req, res) => {
    await auth.sair(req.tokenSessao);
    const { usuario, token, expiraEm } = await auth.entrar(req.body);
    cookie.gravar(res, token, expiraEm);
    res.json(usuario);
  });

  rotas.post('/logout', async (req, res) => {
    await auth.sair(req.tokenSessao);
    cookie.limpar(res);
    res.status(204).end();
  });

  rotas.get('/me', exigirLogin, (req, res) => {
    res.json(req.usuario);
  });

  return rotas;
}
