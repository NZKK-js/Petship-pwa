import { createServer, request } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const pasta = process.argv[2] ?? 'frontend/dist/frontend/browser';
const porta = Number(process.argv[3] ?? 4200);
const api = { host: '127.0.0.1', port: 3000 };
const conf = await readFile(new URL('../frontend/nginx/seguranca.conf', import.meta.url), 'utf8');
const seguranca = Object.fromEntries(
  [...conf.matchAll(/^add_header ([\w-]+) "(.+)" always;$/gmu)].map((m) => [m[1], m[2]]),
);
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };

createServer(async (req, res) => {
  const caminho = new URL(req.url, 'http://x').pathname;
  if (caminho.startsWith('/api/') || caminho === '/health') {
    const proxy = request({ ...api, path: req.url, method: req.method,
      headers: { ...req.headers, 'x-forwarded-for': req.socket.remoteAddress } }, (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    });
    req.pipe(proxy);
    proxy.on('error', () => { res.writeHead(502); res.end(); });
    return;
  }
  const arquivo = normalize(join(pasta, decodeURIComponent(caminho)));
  let corpo, nome = arquivo;
  try {
    if (!arquivo.startsWith(normalize(pasta)) || caminho.endsWith('/')) throw new Error();
    corpo = await readFile(arquivo);
  } catch {
    nome = join(pasta, 'index.html');
    corpo = await readFile(nome);
  }
  const semCache = /index\.html$|ngsw|worker|manifest/u.test(nome);
  res.writeHead(200, { ...seguranca, 'Content-Type': tipos[extname(nome)] ?? 'application/octet-stream',
    'Cache-Control': semCache ? 'no-cache' : 'max-age=31536000' });
  res.end(corpo);
}).listen(porta, '127.0.0.1', () => console.log(`PWA em http://localhost:${porta}`));
