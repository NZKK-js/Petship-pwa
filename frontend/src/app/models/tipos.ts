export type TipoUsuario = 'tutor' | 'ong';
export type Especie = 'cao' | 'gato' | 'outro';
export type Porte = 'pequeno' | 'medio' | 'grande';

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  tipo: TipoUsuario;
}

export interface AlertaAtivo {
  id: string;
  descricao: string | null;
  lat: number;
  lng: number;
  criadoEm: string;
}

export interface Pet {
  id: string;
  nome: string;
  especie: Especie;
  porte: Porte | null;
  descricao: string | null;
  fotoUrl: string | null;
  disponivelAdocao: boolean;
  criadoEm: string;
  perdido?: boolean;
  totalLeituras?: number;
  alertaAtivo?: AlertaAtivo | null;
  coleiraAtiva?: boolean;
  coleiraToken?: string | null;
}

export interface PetPayload {
  nome: string;
  especie: Especie;
  porte: Porte | '';
  descricao: string;
  disponivelAdocao: boolean;
}

export interface Leitura {
  id: string;
  lat: number | null;
  lng: number | null;
  mensagem: string | null;
  contato: string | null;
  criadaEm: string;
  coleiraAtual: boolean;
}

export interface Solicitacao {
  id: string;
  mensagem: string | null;
  criadaEm: string;
  adotante: { nome: string; email: string };
}

export interface PetPublico {
  nome: string;
  especie: Especie;
  porte: Porte | null;
  fotoUrl: string | null;
  perdido: boolean;
  alertaDescricao: string | null;
}

export interface AlertaProximo {
  id: string;
  descricao: string | null;
  lat: number;
  lng: number;
  criadoEm: string;
  distanciaKm: number;
  pet: { nome: string; especie: Especie; porte: Porte | null; fotoUrl: string | null };
}

export interface AnimalAdocao {
  id: string;
  nome: string;
  especie: Especie;
  porte: Porte | null;
  descricao: string | null;
  fotoUrl: string | null;
  ong: string;
}

export interface ErroApi {
  erro: { codigo: string; mensagem: string; campos?: Record<string, string> };
}

export const NOMES_ESPECIE: Record<Especie, string> = { cao: 'Cão', gato: 'Gato', outro: 'Outro' };
export const NOMES_PORTE: Record<Porte, string> = { pequeno: 'Pequeno', medio: 'Médio', grande: 'Grande' };
