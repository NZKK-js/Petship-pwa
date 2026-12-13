import { readFile, readdir } from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const raiz = new URL('../../', import.meta.url);
let ids = 0;
const fontes = new Set();
const mensagensUI = [];

class No {
  constructor(type) { this.id = `${++ids}:1`; this.type = type; this.name = type; this.children = []; this.parent = null; this.x = 0; this.y = 0; this.width = 100; this.height = 100; this._data = {}; this.reactions = []; this.fills = []; }
  appendChild(filho) { if (filho.parent) filho.parent.children.splice(filho.parent.children.indexOf(filho), 1); filho.parent = this; this.children.push(filho); }
  resize(w, h) { assert.ok(w >= 0.01 && h >= 0.01, `resize inválido ${w}x${h}`); this.width = w; this.height = h; }
  resizeWithoutConstraints(w, h) { this.resize(w, h); }
  setPluginData(k, v) { this._data[k] = v; }
  getPluginData(k) { return this._data[k] ?? ''; }
  remove() { if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1); this.parent = null; this.removido = true; }
  async setReactionsAsync(r) { this.reactions = r; }
  async setFillStyleIdAsync(id) { this.fillStyleId = id; }
  async setTextStyleIdAsync(id) { this.textStyleId = id; }
}
class Texto extends No {
  set characters(v) { assert.ok(fontes.has(`${this.fontName.family}/${this.fontName.style}`), `fonte não carregada: ${JSON.stringify(this.fontName)}`); this._c = v; }
  get characters() { return this._c; }
}
class Pagina extends No { constructor() { super('PAGE'); this.flowStartingPoints = []; this.carregada = false; } async loadAsync() { this.carregada = true; } }

const raizDoc = { children: [new Pagina()] };
raizDoc.children[0].name = 'Page 1';
let paginaAtual = raizDoc.children[0];
const estilosCor = [], estilosTexto = [];
let onmessage;

function tamanhoPng(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  assert.equal(v.getUint32(0), 0x89504e47, 'não é PNG');
  return { width: v.getUint32(16), height: v.getUint32(20) };
}

const figma = {
  root: raizDoc,
  get currentPage() { return paginaAtual; },
  showUI() {},
  ui: { set onmessage(fn) { onmessage = fn; }, postMessage: (m) => mensagensUI.push(m) },
  notify() {},
  closePlugin() {},
  createPage() { const p = new Pagina(); raizDoc.children.push(p); return p; },
  async setCurrentPageAsync(p) { await p.loadAsync(); paginaAtual = p; },
  async loadFontAsync(f) { fontes.add(`${f.family}/${f.style}`); },
  async getLocalPaintStylesAsync() { return estilosCor; },
  async getLocalTextStylesAsync() { return estilosTexto; },
  createPaintStyle() { const s = { id: `S:${++ids}`, name: '', paints: [] }; estilosCor.push(s); return s; },
  createTextStyle() { const s = { id: `S:${++ids}`, name: '', fontName: { family: 'Inter', style: 'Regular' } }; estilosTexto.push(s); return s; },
  createText() { const t = new Texto('TEXT'); t.fontName = { family: 'Inter', style: 'Regular' }; paginaAtual.appendChild(t); return t; },
  createFrame() { const f = new No('FRAME'); paginaAtual.appendChild(f); return f; },
  createRectangle() { const r = new No('RECTANGLE'); paginaAtual.appendChild(r); return r; },
  createSection() { const s = new No('SECTION'); paginaAtual.appendChild(s); return s; },
  createImage(bytes) { const d = tamanhoPng(bytes); return { hash: `img${++ids}`, getSizeAsync: async () => d }; },
  viewport: { scrollAndZoomIntoView() {} },
  base64Decode: (b64) => new Uint8Array(Buffer.from(b64, 'base64')),
};

const codigo = await readFile(new URL('figma-plugin/code.js', raiz), 'utf8');
vm.runInNewContext(codigo, { figma, __html__: '', console, Map, Set, Math, JSON, Promise, Error, parseInt, String, Number, Uint8Array, Buffer });

const NOMES_OFICIAIS = Object.keys(JSON.parse(await readFile(new URL('docs/figma/hotspots.json', raiz), 'utf8')).desktop);
const cp437 = '\u00c7\u00fc\u00e9\u00e2\u00e4\u00e0\u00e5\u00e7\u00ea\u00eb\u00e8\u00ef\u00ee\u00ec\u00c4\u00c5\u00c9\u00e6\u00c6\u00f4\u00f6\u00f2\u00fb\u00f9\u00ff\u00d6\u00dc\u00a2\u00a3\u00a5\u20a7\u0192\u00e1\u00ed\u00f3\u00fa\u00f1\u00d1\u00aa\u00ba\u00bf\u2310\u00ac\u00bd\u00bc\u00a1\u00ab\u00bb\u2591\u2592\u2593\u2502\u2524\u2561\u2562\u2556\u2555\u2563\u2551\u2557\u255d\u255c\u255b\u2510\u2514\u2534\u252c\u251c\u2500\u253c\u255e\u255f\u255a\u2554\u2569\u2566\u2560\u2550\u256c\u2567\u2568\u2564\u2565\u2559\u2558\u2552\u2553\u256b\u256a\u2518\u250c\u2588\u2584\u258c\u2590\u2580\u03b1\u00df\u0393\u03c0\u03a3\u03c3\u00b5\u03c4\u03a6\u0398\u03a9\u03b4\u221e\u03c6\u03b5\u2229\u2261\u00b1\u2265\u2264\u2320\u2321\u00f7\u2248\u00b0\u2219\u00b7\u221a\u207f\u00b2\u25a0\u00a0';
const estragar = (n) => [...Buffer.from(n, 'utf8')].map((b) => (b < 128 ? String.fromCharCode(b) : cp437[b - 128])).join('');
const PNG_ANTIGO = new Uint8Array(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
const VARIACOES = {
  'arquivos sem acento (zip novo)': (arquivo) => arquivo,
  'acento estragado + duplicado (zip antigo extraído 2 vezes no Windows)': (arquivo, oficial) => [estragar(oficial), oficial.normalize('NFD')],
  'antigo e novo na mesma pasta': (arquivo, oficial) => [{ nome: estragar(oficial), modificado: 1000, antigo: true }, { nome: arquivo, modificado: 2000 }],
};

async function executar(variacao = VARIACOES['arquivos sem acento (zip novo)']) {
  await onmessage({ tipo: 'inicio' });
  for (const tamanho of ['desktop', 'mobile']) {
    const pasta = new URL(`docs/figma/${tamanho}/`, raiz);
    for (const arquivo of (await readdir(pasta)).filter((a) => a.endsWith('.png'))) {
      const bytes = new Uint8Array(await readFile(new URL(arquivo, pasta)));
      const base = arquivo.replace(/\.png$/, '');
      const oficial = NOMES_OFICIAIS.find((n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '') === base) ?? base;
      for (const v of [variacao(base, oficial)].flat()) {
        const { nome, modificado = 0, antigo = false } = typeof v === 'string' ? { nome: v } : v;
        const conteudo = antigo ? PNG_ANTIGO : bytes;
        await onmessage({ tipo: 'imagem', tamanho, nome, bytes: conteudo, modificado });
      }
    }
  }
  mensagensUI.length = 0;
  await onmessage({ tipo: 'montar' });
  const fim = mensagensUI.at(-1);
  assert.equal(fim.tipo, 'pronto', JSON.stringify(fim));
  return fim.resumo;
}

const resumo = await executar();
const paginas = Object.fromEntries(raizDoc.children.map((p) => [p.name, p]));
assert.deepEqual(Object.keys(paginas).sort(), ['Desktop', 'Estilos', 'Mobile']);
assert.equal(estilosCor.length, 9);
assert.equal(estilosTexto.length, 5);
const logo = paginas.Estilos.children.find((n) => n.name === 'Logo Petship');
assert.ok(logo && logo.width === 611 && logo.height === 720, 'logo na página Estilos');
console.log('Estilos: paleta, tipografia e logo (611x720)');

for (const nome of ['Desktop', 'Mobile']) {
  const pg = paginas[nome];
  const frames = pg.children.filter((n) => n.type === 'FRAME');
  const porId = new Map(frames.map((f) => [f.id, f]));
  assert.equal(frames.length, 33, `${nome}: 33 frames`);
  assert.ok(frames.every((f) => f.overflowDirection === 'VERTICAL'), `${nome}: rolagem vertical ligada em todos os frames`);
  const alturaAparelho = nome === 'Mobile' ? 844 : 900;
  for (const f of frames) {
    const conteudo = f.children[0];
    assert.equal(conteudo.name, 'Conteúdo');
    assert.ok(f.height <= alturaAparelho, `${f.name}: tela maior que o aparelho (${f.height})`);
    assert.ok(conteudo.height >= f.height, `${f.name}: conteúdo menor que a tela`);
    if (nome === 'Mobile') {
      const ultima = f.children.at(-1);
      assert.equal(ultima.name, 'Barra de status (fixa)', `${f.name}: barra de status precisa ser a camada de cima`);
      assert.equal(f.numberOfFixedChildren, 1);
      assert.ok(ultima.y === 0 && ultima.height === 47);
    }
  }
  const rolam = frames.filter((f) => f.children[0].height > f.height).length;
  console.log(`${nome}: ${rolam} telas com conteúdo maior que o aparelho (rolam), ${frames.length - rolam} cabem inteiras`);
  const hotspots = frames.flatMap((f) => f.children[0].children);
  const quebrados = hotspots.filter((h) => !h.reactions.length || !porId.has(h.reactions[0].actions[0].destinationId));
  assert.equal(quebrados.length, 0, `${nome}: hotspots sem destino válido: ${quebrados.map((h) => h.name)}`);
  for (const f of frames) {
    const c = f.children[0];
    for (const h of c.children) assert.ok(h.x >= -2 && h.y >= -2 && h.x + h.width <= c.width + 4 && h.y + h.height <= c.height + 4, `${f.name}: hotspot fora do conteúdo (${h.name})`);
  }
  assert.equal(pg.flowStartingPoints.length, 4);
  assert.ok(pg.flowStartingPoints.every((p) => porId.get(p.nodeId).parent === pg), 'início de flow precisa ser frame de nível superior (sem seção)');
  assert.equal(pg.children.filter((n) => n.type === 'SECTION').length, 0);
  assert.ok(pg.flowStartingPoints.every((p) => porId.has(p.nodeId)));
  const carregando = frames.find((f) => f.name === '04c Meus pets - carregando');
  assert.equal(carregando.reactions[0].trigger.type, 'AFTER_TIMEOUT');
  console.log(`${nome}: ${frames.length} frames, ${hotspots.length} hotspots ligados, fluxos: ${pg.flowStartingPoints.map((p) => p.name).join(', ')}`);
}

await executar(VARIACOES['acento estragado + duplicado (zip antigo extraído 2 vezes no Windows)']);
for (const nome of ['Desktop', 'Mobile']) {
  const frames = paginas[nome].children.filter((n) => n.type === 'FRAME');
  assert.equal(frames.length, 33, `${nome}: nomes estragados geraram ${frames.length} frames`);
  assert.deepEqual(frames.map((f) => f.name).sort(), [...NOMES_OFICIAIS].sort(), 'frames com nome oficial (com acento)');
  const semDestino = frames.flatMap((f) => f.children[0].children).filter((h) => !h.reactions.length);
  assert.equal(semDestino.length, 0);
  console.log(`${nome} com nomes estragados: 33 frames, nomes oficiais recuperados (ex.: ${estragar('01 Início')} → 01 Início)`);
}

await executar(VARIACOES['antigo e novo na mesma pasta']);
for (const nome of ['Desktop', 'Mobile']) {
  const frames = paginas[nome].children.filter((n) => n.type === 'FRAME');
  assert.equal(frames.length, 33);
  assert.ok(frames.every((f) => f.children[0].width > 1), 'usou a imagem antiga em vez da nova');
  console.log(`${nome} com arquivos antigos e novos misturados: usou as 33 imagens novas`);
}

await executar();
for (const nome of ['Desktop', 'Mobile']) {
  const frames = paginas[nome].children.filter((n) => n.type === 'FRAME');
  assert.equal(frames.length, 33, 'segunda execução duplicou frames');
}
assert.equal(estilosCor.length, 9, 'segunda execução duplicou estilos');
assert.equal(raizDoc.children.length, 3, 'segunda execução duplicou páginas');
console.log(`OK · resumo: ${JSON.stringify(resumo)} · segunda execução sem duplicar`);
