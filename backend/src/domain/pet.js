import { DadosInvalidos, Proibido } from './erros.js';
import { urlDaFoto } from './foto.js';
import { coordenadas } from './localizacao.js';
import { booleano, objetoCom, opcao, texto } from './validacao.js';

export const ESPECIES = ['cao', 'gato', 'outro'];
export const PORTES = ['pequeno', 'medio', 'grande'];

export function dadosPet(input, responsavel) {
  objetoCom(input, ['nome', 'especie', 'porte', 'descricao', 'disponivelAdocao']);
  const disponivelAdocao = booleano(input.disponivelAdocao, 'disponivelAdocao');
  if (disponivelAdocao && responsavel.tipo !== 'ong') {
    throw new Proibido('Só uma ONG pode colocar um animal para adoção.');
  }
  return {
    nome: texto(input.nome, 'nome', { max: 60 }),
    especie: opcao(input.especie, 'especie', ESPECIES),
    porte: opcao(input.porte, 'porte', PORTES, { obrigatorio: false }),
    descricao: texto(input.descricao, 'descricao', { max: 500, obrigatorio: false, multilinha: true }),
    disponivelAdocao,
  };
}

export function dadosAlerta(input) {
  objetoCom(input, ['descricao', 'lat', 'lng']);
  return {
    descricao: texto(input.descricao, 'descricao', { max: 300, obrigatorio: false, multilinha: true }),
    ...coordenadas(input.lat, input.lng, { obrigatorio: true }),
  };
}

export function dadosEncerramento(input) {
  objetoCom(input, ['status']);
  if (input.status !== 'encontrado') {
    throw new DadosInvalidos('Para encerrar o alerta, envie status "encontrado".', { status: 'valor inválido' });
  }
  return { status: 'encontrado' };
}

export function dadosLeitura(input) {
  objetoCom(input ?? {}, ['lat', 'lng', 'mensagem', 'contato']);
  const dados = input ?? {};
  return {
    ...coordenadas(dados.lat, dados.lng, { obrigatorio: false }),
    mensagem: texto(dados.mensagem, 'mensagem', { max: 300, obrigatorio: false, multilinha: true }),
    contato: texto(dados.contato, 'contato', { max: 120, obrigatorio: false }),
  };
}

export function dadosSolicitacao(input) {
  objetoCom(input ?? {}, ['mensagem']);
  return {
    mensagem: texto((input ?? {}).mensagem, 'mensagem', { max: 500, obrigatorio: false, multilinha: true }),
  };
}

export function visaoPublica(pet, alerta) {
  return {
    nome: pet.nome,
    especie: pet.especie,
    porte: pet.porte,
    fotoUrl: urlDaFoto(pet.foto),
    perdido: Boolean(alerta),
    alertaDescricao: alerta?.descricao ?? null,
  };
}
