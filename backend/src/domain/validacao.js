import { DadosInvalidos } from './erros.js';

const controle = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u;
const controleComQuebra = /[\u0000-\u001f\u007f]/u;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

export function objetoCom(input, permitidos) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new DadosInvalidos('Envie um objeto JSON.');
  }
  const extras = Object.keys(input).filter((chave) => !permitidos.includes(chave));
  if (extras.length) {
    throw new DadosInvalidos(`Campos não aceitos: ${extras.join(', ')}.`);
  }
  return input;
}

export function texto(valor, campo, { min = 1, max, obrigatorio = true, multilinha = false }) {
  if (valor === undefined || valor === null || valor === '') {
    if (obrigatorio) throw new DadosInvalidos(`Informe ${campo}.`, { [campo]: 'obrigatório' });
    return null;
  }
  if (typeof valor !== 'string') {
    throw new DadosInvalidos(`${campo} deve ser texto.`, { [campo]: 'tipo inválido' });
  }
  const limpo = valor.trim();
  if ((multilinha ? controle : controleComQuebra).test(limpo)) {
    throw new DadosInvalidos(`${campo} contém caracteres não permitidos.`, { [campo]: 'caracteres inválidos' });
  }
  if (!limpo && !obrigatorio) return null;
  if (limpo.length < min || limpo.length > max) {
    throw new DadosInvalidos(`${campo} deve ter entre ${min} e ${max} caracteres.`, { [campo]: 'tamanho' });
  }
  return limpo;
}

export function opcao(valor, campo, opcoes, { obrigatorio = true } = {}) {
  if (valor === undefined || valor === null || valor === '') {
    if (obrigatorio) throw new DadosInvalidos(`Informe ${campo}.`, { [campo]: 'obrigatório' });
    return null;
  }
  if (!opcoes.includes(valor)) {
    throw new DadosInvalidos(`${campo} deve ser: ${opcoes.join(', ')}.`, { [campo]: 'valor inválido' });
  }
  return valor;
}

export function booleano(valor, campo) {
  if (valor === undefined || valor === null || valor === '') return false;
  if (valor === true || valor === 'true') return true;
  if (valor === false || valor === 'false') return false;
  throw new DadosInvalidos(`${campo} deve ser true ou false.`, { [campo]: 'valor inválido' });
}

export function ehUuid(valor) {
  return typeof valor === 'string' && uuid.test(valor);
}

export function pagina(valor) {
  if (valor === undefined) return 1;
  if (typeof valor !== 'string' || !/^\d{1,4}$/u.test(valor) || Number(valor) < 1 || Number(valor) > 1000) {
    throw new DadosInvalidos('page deve ser um inteiro de 1 a 1000.', { page: 'valor inválido' });
  }
  return Number(valor);
}
