import { DadosInvalidos } from './erros.js';

export function coordenadas(lat, lng, { obrigatorio }) {
  const vazio = (v) => v === undefined || v === null || v === '';
  if (vazio(lat) && vazio(lng)) {
    if (obrigatorio) throw new DadosInvalidos('Informe a localização.', { lat: 'obrigatório', lng: 'obrigatório' });
    return { lat: null, lng: null };
  }
  if (vazio(lat) || vazio(lng)) {
    throw new DadosInvalidos('Envie lat e lng juntas.', { lat: 'par incompleto', lng: 'par incompleto' });
  }
  const numerico = (v) => typeof v === 'number' || (typeof v === 'string' && /^-?\d{1,3}(\.\d{1,10})?$/u.test(v));
  const la = Number(lat);
  const ln = Number(lng);
  if (!numerico(lat) || !numerico(lng) || !Number.isFinite(la) || la < -90 || la > 90 || !Number.isFinite(ln) || ln < -180 || ln > 180) {
    throw new DadosInvalidos('Coordenadas fora do intervalo.', { lat: 'intervalo', lng: 'intervalo' });
  }
  return { lat: arredondar(la), lng: arredondar(ln) };
}

export function arredondar(valor) {
  return Math.round(valor * 1000) / 1000;
}

export function raioKm(valor) {
  if (valor === undefined) return 5;
  const numero = Number(valor);
  if (typeof valor !== 'string' || !Number.isFinite(numero) || numero <= 0 || numero > 20) {
    throw new DadosInvalidos('raioKm deve ser maior que 0 e no máximo 20.', { raioKm: 'intervalo' });
  }
  return numero;
}
