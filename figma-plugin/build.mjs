import { readFile, writeFile } from 'node:fs/promises';

const raiz = new URL('../', import.meta.url);
const fonte = await readFile(new URL('figma-plugin/src/code.src.js', raiz), 'utf8');
const hotspots = JSON.parse(await readFile(new URL('docs/figma/hotspots.json', raiz), 'utf8'));
const marcador = '/*HOTSPOTS*/ { desktop: {}, mobile: {} }';
if (!fonte.includes(marcador)) throw new Error('Marcador de hotspots não encontrado em code.src.js');
const logo = (await readFile(new URL('frontend/public/logo/petship-logo.png', raiz))).toString('base64');
if (!fonte.includes("/*LOGO*/ ''")) throw new Error('Marcador da logo não encontrado em code.src.js');
const barra = (await readFile(new URL('docs/figma/barra-status.png', raiz))).toString('base64');
if (!fonte.includes("/*BARRA*/ ''")) throw new Error('Marcador da barra de status não encontrado em code.src.js');
const saida = fonte.replace('// @ts-check\n', '').replace("/*BARRA*/ ''", `'${barra}'`).replace(marcador, JSON.stringify(hotspots)).replace("/*LOGO*/ ''", `'${logo}'`);
await writeFile(new URL('figma-plugin/code.js', raiz), `// Gerado por build.mjs a partir de src/code.src.js. Não edite à mão.\n${saida}`);
const total = Object.values(hotspots).reduce((s, t) => s + Object.values(t).reduce((a, l) => a + l.length, 0), 0);
console.log(`code.js gerado: ${Object.keys(hotspots.desktop).length} telas desktop, ${Object.keys(hotspots.mobile).length} mobile, ${total} hotspots`);
