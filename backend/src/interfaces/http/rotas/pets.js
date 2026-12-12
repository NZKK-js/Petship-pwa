import { Router } from 'express';
import { exigirLogin } from '../middlewares/sessao.js';
import { uploadFoto } from '../middlewares/upload.js';

export function rotasPets({ pets, coleiras, alertas, adocoes }) {
  const rotas = Router();
  rotas.use(exigirLogin);

  rotas.get('/', async (req, res) => {
    res.json(await pets.listar(req.usuario, req.query.page));
  });

  rotas.post('/', uploadFoto, async (req, res) => {
    const pet = await pets.cadastrar(req.usuario, { ...req.body }, req.file?.buffer);
    res.status(201).location(`/api/pets/${pet.id}`).json(pet);
  });

  rotas.get('/:id', async (req, res) => {
    res.json(await pets.detalhar(req.usuario, req.params.id));
  });

  rotas.put('/:id', async (req, res) => {
    res.json(await pets.atualizar(req.usuario, req.params.id, req.body));
  });

  rotas.delete('/:id', async (req, res) => {
    await pets.remover(req.usuario, req.params.id);
    res.status(204).end();
  });

  rotas.post('/:id/coleiras', async (req, res) => {
    res.status(201).json(await coleiras.gerar(req.usuario, req.params.id));
  });

  rotas.get('/:id/coleira/qr.png', async (req, res) => {
    const png = await coleiras.qrPng(req.usuario, req.params.id);
    res.type('png').set('Content-Disposition', 'inline; filename="coleira-petship.png"').send(png);
  });

  rotas.get('/:id/leituras', async (req, res) => {
    res.json(await coleiras.listarLeituras(req.usuario, req.params.id, req.query.page));
  });

  rotas.post('/:id/alertas', async (req, res) => {
    res.status(201).json(await alertas.criar(req.usuario, req.params.id, req.body));
  });

  rotas.get('/:id/solicitacoes', async (req, res) => {
    res.json(await adocoes.listarDoPet(req.usuario, req.params.id));
  });

  return rotas;
}

export function rotasAlertas({ alertas }) {
  const rotas = Router();
  rotas.patch('/:id', exigirLogin, async (req, res) => {
    res.json(await alertas.encerrar(req.usuario, req.params.id, req.body));
  });
  return rotas;
}

export function rotasAdocoes({ adocoes }) {
  const rotas = Router();
  rotas.post('/:petId/solicitacoes', exigirLogin, async (req, res) => {
    res.status(201).json(await adocoes.solicitar(req.usuario, req.params.petId, req.body));
  });
  return rotas;
}

export function rotasPush({ push }) {
  const rotas = Router();
  rotas.get('/chave-publica', (req, res) => res.json(push.chavePublica()));
  rotas.post('/inscricoes', exigirLogin, async (req, res) => {
    await push.inscrever(req.usuario, req.body);
    res.status(201).json({ inscrito: true });
  });
  rotas.delete('/inscricoes', exigirLogin, async (req, res) => {
    await push.cancelar(req.usuario, req.body);
    res.status(204).end();
  });
  return rotas;
}
