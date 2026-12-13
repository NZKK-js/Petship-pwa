const HOTSPOTS = /*HOTSPOTS*/ { desktop: {}, mobile: {} };

const MARCA = 'petship';

const LOGO_PNG = /*LOGO*/ '';

const BARRA_PNG = /*BARRA*/ '';

const GRUPOS = [
  {
    titulo: '1 · Fluxo do tutor',
    telas: ['01 Início', '03a Criar conta', '04b Meus pets - vazio', '05a Cadastrar pet', '05d Cadastrar pet - com foto',
      '06a Pet - sem coleira', '06b Pet - coleira gerada', '06c Pet - perdido com leituras', '04a Meus pets - lista', '05c Editar pet'],
  },
  {
    titulo: '2 · Quem encontra o pet',
    telas: ['08b Página do QR - PERDIDO', '08c Página do QR - preenchendo aviso', '08d Página do QR - tutor avisado',
      '08a Página do QR - normal', '08e Página do QR - coleira inválida', '09a Perdidos perto - antes da busca', '09b Perdidos perto - resultados'],
  },
  {
    titulo: '3 · Adoção e ONG',
    telas: ['10a Adoção - vitrine', '10c Adoção - pedido', '10d Adoção - pedido enviado', '03b Criar conta - ONG', '07a ONG - animais',
      '07b ONG - pedidos de adoção'],
  },
  {
    titulo: '4 · Estados (vazio, carregando, erro, offline, 404)',
    telas: ['02a Entrar', '02b Entrar - validação', '02c Entrar - erro de login', '04c Meus pets - carregando', '04d Meus pets - erro de rede',
      '05b Cadastrar pet - validação', '09c Perdidos perto - vazio', '10b Adoção - vazio', '11 Offline - página do QR pelo cache',
      '12 Página não encontrada 404'],
  },
];

const FLUXOS = [
  { tela: '01 Início', nome: 'Tutor' },
  { tela: '08b Página do QR - PERDIDO', nome: 'Quem encontra o pet' },
  { tela: '10a Adoção - vitrine', nome: 'Adoção' },
  { tela: '02a Entrar', nome: 'Estados de erro' },
];

const CORES = [
  { nome: 'Primária', hex: '#0F766E', uso: 'Cabeçalho, botões, links' },
  { nome: 'Primária escura', hex: '#115E59', uso: 'Hover e títulos' },
  { nome: 'Destaque', hex: '#F97316', uso: 'Selo PERDIDO (texto escuro por cima)' },
  { nome: 'Destaque texto', hex: '#C2410C', uso: 'Laranja usado como texto' },
  { nome: 'Texto', hex: '#1F2937', uso: 'Corpo do texto' },
  { nome: 'Texto suave', hex: '#4B5563', uso: 'Legendas' },
  { nome: 'Fundo', hex: '#F8FAF9', uso: 'Fundo das páginas' },
  { nome: 'Erro', hex: '#B91C1C', uso: 'Mensagens de erro' },
  { nome: 'Sucesso', hex: '#166534', uso: 'Mensagens de sucesso' },
];

const TEXTOS = [
  { nome: 'Título 1', tamanho: 32, peso: 'Bold' },
  { nome: 'Título 2', tamanho: 20, peso: 'Semi Bold' },
  { nome: 'Corpo', tamanho: 16, peso: 'Regular' },
  { nome: 'Legenda', tamanho: 14, peso: 'Regular' },
  { nome: 'Botão', tamanho: 16, peso: 'Semi Bold' },
];

let recebidas = { desktop: [], mobile: [] };

function chave(nome) {
  return nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

const NOMES_OFICIAIS = new Map(
  [...GRUPOS.flatMap((g) => g.telas), ...Object.keys(HOTSPOTS.desktop), ...Object.keys(HOTSPOTS.mobile)].map((n) => [chave(n), n]),
);

function nomeOficial(nome) {
  const exato = NOMES_OFICIAIS.get(chave(nome));
  if (exato) return exato;
  const semEstranhos = nome.replace(/[^\x20-\x7e]+/g, '');
  for (const [k, oficial] of NOMES_OFICIAIS) {
    const soAscii = oficial.normalize('NFC').replace(/[^\x20-\x7e]+/g, '');
    if (chave(soAscii) === chave(semEstranhos) || k === chave(semEstranhos)) return oficial;
  }
  return nome;
}

figma.showUI(__html__, { width: 440, height: 560, themeColors: true });

figma.ui.onmessage = async (msg) => {
  if (msg.tipo === 'inicio') {
    recebidas = { desktop: [], mobile: [] };
  } else if (msg.tipo === 'imagem') {
    const lista = recebidas[ (msg.tamanho)];
    const nome = nomeOficial(msg.nome);
    const nova = { nome, bytes: msg.bytes, modificado: Number(msg.modificado) || 0 };
    const i = lista.findIndex((x) => x.nome === nome);
    if (i < 0) lista.push(nova);
    else if (nova.modificado > lista[i].modificado) lista[i] = nova;
  } else if (msg.tipo === 'montar') {
    try {
      const resumo = await montar();
      figma.ui.postMessage({ tipo: 'pronto', resumo });
      figma.notify('Protótipo do Petship montado!');
    } catch (erro) {
      const mensagem = erro instanceof Error ? erro.message : String(erro);
      figma.ui.postMessage({ tipo: 'erro', mensagem });
      figma.notify(`Erro: ${mensagem}`, { error: true });
    }
  } else if (msg.tipo === 'fechar') {
    figma.closePlugin();
  }
};

function progresso(texto) {
  figma.ui.postMessage({ tipo: 'progresso', texto });
}

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

function marcar(no) {
  no.setPluginData(MARCA, '1');
  return no;
}

async function pagina(nome) {
  const existente = figma.root.children.find((p) => p.name === nome);
  if (existente) {
    await existente.loadAsync();
    return existente;
  }
  const unica = figma.root.children[0];
  if (figma.root.children.length === 1 && unica.name === 'Page 1') {
    await unica.loadAsync();
    if (unica.children.length === 0) {
      unica.name = nome;
      return unica;
    }
  }
  const nova = figma.createPage();
  nova.name = nome;
  return nova;
}

function limparAnterior(pg) {
  for (const no of [...pg.children]) {
    if (no.getPluginData(MARCA) === '1') no.remove();
  }
}

async function carregarFontes() {
  for (const style of ['Regular', 'Semi Bold', 'Bold']) {
    await figma.loadFontAsync({ family: 'Inter', style });
  }
}

async function criarEstilos() {
  const corExistente = await figma.getLocalPaintStylesAsync();
  const cores = new Map();
  for (const c of CORES) {
    const nome = `Petship/${c.nome}`;
    const estilo = corExistente.find((s) => s.name === nome) ?? figma.createPaintStyle();
    estilo.name = nome;
    estilo.description = `${c.hex} · ${c.uso}`;
    estilo.paints = [{ type: 'SOLID', color: rgb(c.hex) }];
    cores.set(c.nome, estilo);
  }

  const textoExistente = await figma.getLocalTextStylesAsync();
  const textos = new Map();
  for (const t of TEXTOS) {
    const nome = `Petship/${t.nome}`;
    const estilo = textoExistente.find((s) => s.name === nome) ?? figma.createTextStyle();
    estilo.name = nome;
    estilo.fontName = { family: 'Inter', style: t.peso };
    estilo.fontSize = t.tamanho;
    estilo.lineHeight = { unit: 'PERCENT', value: 140 };
    textos.set(t.nome, estilo);
  }
  return { cores, textos };
}

async function texto(conteudo, estilo, cor) {
  const t = figma.createText();
  t.fontName =  (estilo.fontName);
  t.characters = conteudo;
  await t.setTextStyleIdAsync(estilo.id);
  if (cor) await t.setFillStyleIdAsync(cor.id);
  return t;
}

async function desenharEstilos(pg, { cores, textos }) {
  limparAnterior(pg);
  const titulo =  (textos.get('Título 1'));
  const corpo =  (textos.get('Corpo'));
  const legenda =  (textos.get('Legenda'));
  const corTexto = cores.get('Texto');
  const corSuave = cores.get('Texto suave');

  const paleta = figma.createFrame();
  marcar(paleta);
  paleta.name = 'Paleta';
  paleta.layoutMode = 'HORIZONTAL';
  paleta.layoutWrap = 'WRAP';
  paleta.itemSpacing = 24;
  paleta.counterAxisSpacing = 24;
  paleta.paddingTop = paleta.paddingBottom = paleta.paddingLeft = paleta.paddingRight = 40;
  paleta.resize(1100, 100);
  paleta.primaryAxisSizingMode = 'FIXED';
  paleta.counterAxisSizingMode = 'AUTO';
  pg.appendChild(paleta);

  for (const c of CORES) {
    const card = figma.createFrame();
    card.name = c.nome;
    card.layoutMode = 'VERTICAL';
    card.itemSpacing = 8;
    card.fills = [];
    card.primaryAxisSizingMode = 'AUTO';
    card.counterAxisSizingMode = 'FIXED';
    card.resize(220, 10);
    const amostra = figma.createRectangle();
    amostra.resize(220, 96);
    amostra.cornerRadius = 12;
    await amostra.setFillStyleIdAsync((cores.get(c.nome)).id);
    if (c.hex === '#F8FAF9') amostra.strokes = [{ type: 'SOLID', color: rgb('#D1D5DB') }];
    card.appendChild(amostra);
    card.appendChild(await texto(c.nome, corpo, corTexto));
    card.appendChild(await texto(`${c.hex} · ${c.uso}`, legenda, corSuave));
    paleta.appendChild(card);
  }

  const tipografia = figma.createFrame();
  marcar(tipografia);
  tipografia.name = 'Tipografia (Inter)';
  tipografia.layoutMode = 'VERTICAL';
  tipografia.itemSpacing = 20;
  tipografia.paddingTop = tipografia.paddingBottom = tipografia.paddingLeft = tipografia.paddingRight = 40;
  tipografia.primaryAxisSizingMode = 'AUTO';
  tipografia.counterAxisSizingMode = 'AUTO';
  pg.appendChild(tipografia);
  tipografia.x = 0;
  tipografia.y = paleta.height + 80;
  for (const t of TEXTOS) {
    tipografia.appendChild(await texto(`${t.nome} · ${t.tamanho}px ${t.peso} — Escaneou a coleira, o pet volta para casa.`,
       (textos.get(t.nome)), corTexto));
  }

  if (LOGO_PNG) {
    const imagem = figma.createImage(figma.base64Decode(LOGO_PNG));
    const { width, height } = await imagem.getSizeAsync();
    const logo = figma.createFrame();
    marcar(logo);
    logo.name = 'Logo Petship';
    logo.resize(width, height);
    logo.fills = [{ type: 'IMAGE', imageHash: imagem.hash, scaleMode: 'FIT' }];
    pg.appendChild(logo);
    logo.x = paleta.width + 80;
    logo.y = 0;
  }

  const cabecalho = await texto('Petship · Estilos', titulo, corTexto);
  marcar(cabecalho);
  pg.appendChild(cabecalho);
  cabecalho.y = -80;
}

async function criarFrames(pg, tamanho) {
  limparAnterior(pg);
  const imagens = new Map(recebidas[tamanho].map((i) => [i.nome, i.bytes]));
  const espaco = tamanho === 'desktop' ? 160 : 100;
  const usadas = new Set(GRUPOS.flatMap((g) => g.telas));
  const extras = [...imagens.keys()].filter((n) => !usadas.has(n)).sort();
  const grupos = extras.length ? [...GRUPOS, { titulo: '5 · Outras telas', telas: extras }] : GRUPOS;

  const frames = new Map();
  const ligacoes = [];
  let y = 0;
  let feitas = 0;

  const estiloTitulo = (await figma.getLocalTextStylesAsync()).find((t) => t.name === 'Petship/Título 1');
  for (const grupo of grupos) {
    const telas = grupo.telas.filter((n) => imagens.has(n));
    if (!telas.length) continue;
    const titulo = figma.createText();
    titulo.fontName = { family: 'Inter', style: 'Bold' };
    titulo.characters = grupo.titulo;
    if (estiloTitulo) await titulo.setTextStyleIdAsync(estiloTitulo.id);
    titulo.fontSize = tamanho === 'desktop' ? 64 : 40;
    marcar(titulo);
    pg.appendChild(titulo);
    titulo.x = 0;
    titulo.y = y;

    let x = 0;
    let alturaMax = 0;
    const topo = y + titulo.height + espaco / 2;
    for (const nome of telas) {
      progresso(`${tamanho}: ${++feitas}/${imagens.size} · ${nome}`);
      const imagem = figma.createImage((imagens.get(nome)));
      const { width, height } = await imagem.getSizeAsync();
      const alturaTela = Math.min(height, tamanho === 'mobile' ? 844 : 900);

      const frame = figma.createFrame();
      marcar(frame);
      frame.name = nome;
      frame.resize(width, alturaTela);
      frame.fills = [{ type: 'SOLID', color: rgb('#F8FAF9') }];
      frame.clipsContent = true;
      frame.overflowDirection = 'VERTICAL';
      pg.appendChild(frame);
      frame.x = x;
      frame.y = topo;

      const conteudo = figma.createFrame();
      conteudo.name = 'Conteúdo';
      conteudo.resize(width, height);
      conteudo.fills = [{ type: 'IMAGE', imageHash: imagem.hash, scaleMode: 'FILL' }];
      conteudo.clipsContent = false;
      frame.appendChild(conteudo);
      conteudo.x = 0;
      conteudo.y = 0;

      for (const h of HOTSPOTS[tamanho]?.[nome] ?? []) {
        const r = figma.createRectangle();
        r.name = `${h.global ? 'Menu' : 'Hotspot'} → ${h.destino}`;
        r.resize(Math.max(1, h.w + 4), Math.max(1, h.h + 4));
        r.cornerRadius = 6;
        r.fills = [{ type: 'SOLID', color: rgb('#0F766E'), opacity: 0 }];
        conteudo.appendChild(r);
        r.x = h.x - 2;
        r.y = h.y - 2;
        ligacoes.push({ retangulo: r, destino: h.destino });
      }

      if (tamanho === 'mobile' && BARRA_PNG) {
        const barra = figma.createRectangle();
        barra.name = 'Barra de status (fixa)';
        barra.resize(width, 47);
        barra.fills = [{ type: 'IMAGE', imageHash: figma.createImage(figma.base64Decode(BARRA_PNG)).hash, scaleMode: 'FILL' }];
        frame.appendChild(barra);
        barra.x = 0;
        barra.y = 0;
        frame.numberOfFixedChildren = 1;
      }

      frames.set(nome, frame);
      x += width + espaco;
      alturaMax = Math.max(alturaMax, alturaTela);
    }
    y = topo + alturaMax + espaco * 3;
  }
  return { frames, ligacoes };
}

function navegar(destinoId) {
  return {
    type: 'NODE',
    destinationId: destinoId,
    navigation: 'NAVIGATE',
    transition: { type: 'DISSOLVE', easing: { type: 'EASE_OUT' }, duration: 0.2 },
    resetScrollPosition: true,
  };
}

async function ligarPrototipo(pg, { frames, ligacoes }) {
  let ligadas = 0;
  for (const { retangulo, destino } of ligacoes) {
    const alvo = frames.get(destino);
    if (!alvo) {
      retangulo.remove();
      continue;
    }
    await retangulo.setReactionsAsync([{ trigger: { type: 'ON_CLICK' }, actions: [navegar(alvo.id)] }]);
    ligadas++;
  }

  const carregando = frames.get('04c Meus pets - carregando');
  const lista = frames.get('04a Meus pets - lista');
  if (carregando && lista) {
    await carregando.setReactionsAsync([{ trigger: { type: 'AFTER_TIMEOUT', timeout: 1.5 }, actions: [navegar(lista.id)] }]);
    ligadas++;
  }

  pg.flowStartingPoints = FLUXOS.filter((f) => frames.has(f.tela)).map((f) => ({
    nodeId:  (frames.get(f.tela)).id,
    name: f.nome,
  }));
  return ligadas;
}

async function montar() {
  const total = recebidas.desktop.length + recebidas.mobile.length;
  if (!total) throw new Error('Nenhuma imagem recebida. Escolha as pastas desktop e mobile.');

  progresso('Carregando a fonte Inter...');
  await carregarFontes();

  progresso('Criando estilos de cor e de texto...');
  const estilos = await criarEstilos();
  const paginaEstilos = await pagina('Estilos');
  await desenharEstilos(paginaEstilos, estilos);

  const resumo = { frames: 0, ligacoes: 0, paginas:  ([]) };
  let ultimaPagina = [];
  for (const tamanho of  (['desktop', 'mobile'])) {
    if (!recebidas[tamanho].length) continue;
    const pg = await pagina(tamanho === 'desktop' ? 'Desktop' : 'Mobile');
    await figma.setCurrentPageAsync(pg);
    const montagem = await criarFrames(pg, tamanho);
    progresso(`${tamanho}: ligando o protótipo...`);
    resumo.ligacoes += await ligarPrototipo(pg, montagem);
    resumo.frames += montagem.frames.size;
    resumo.paginas.push(pg.name);
    ultimaPagina = [...pg.children];
  }
  if (ultimaPagina.length) figma.viewport.scrollAndZoomIntoView(ultimaPagina);
  return resumo;
}
