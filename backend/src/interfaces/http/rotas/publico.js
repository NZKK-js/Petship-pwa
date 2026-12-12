import { Router } from 'express';

export function rotasPublicas({ coleiras, alertas, adocoes, limitadores }) {
  const rotas = Router();

  rotas.get('/coleiras/:token', async (req, res) => {
    res.json(await coleiras.verPublico(req.params.token));
  });

  rotas.post('/coleiras/:token/leituras', limitadores.leitura, async (req, res) => {
    res.status(201).json(await coleiras.registrarLeitura(req.params.token, req.body));
  });

  rotas.get('/alertas', async (req, res) => {
    res.json(await alertas.proximos(req.query));
  });

  rotas.get('/adocoes', async (req, res) => {
    res.json(await adocoes.vitrine(req.query));
  });

  return rotas;
}

export function rotasFotos({ fotos }) {
  const rotas = Router();
  rotas.get('/:arquivo', async (req, res) => {
    const foto = await fotos.ler(req.params.arquivo);
    if (!foto) return res.status(404).json({ erro: { codigo: 'NAO_ENCONTRADO', mensagem: 'Foto não encontrada.' } });
    res
      .set({
        'Content-Type': foto.tipo,
        'Cache-Control': 'public, max-age=86400',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Content-Disposition': 'inline',
      })
      .send(foto.conteudo);
  });
  return rotas;
}
