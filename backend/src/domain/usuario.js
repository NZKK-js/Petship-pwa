import { DadosInvalidos } from './erros.js';
import { objetoCom, opcao, texto } from './validacao.js';

export const TIPOS_USUARIO = ['tutor', 'ong'];
const email = /^[^\s@<>()"',;:\\]{1,64}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/u;

function emailValido(valor) {
  const limpo = texto(valor, 'email', { max: 254 }).toLowerCase();
  if (!email.test(limpo)) throw new DadosInvalidos('Informe um e-mail válido.', { email: 'formato' });
  return limpo;
}

export function dadosCadastro(input) {
  objetoCom(input, ['nome', 'email', 'senha', 'tipo']);
  const senha = input.senha;
  if (typeof senha !== 'string' || senha.length < 8 || senha.length > 128) {
    throw new DadosInvalidos('A senha deve ter de 8 a 128 caracteres.', { senha: 'tamanho' });
  }
  return {
    nome: texto(input.nome, 'nome', { min: 2, max: 80 }),
    email: emailValido(input.email),
    senha,
    tipo: opcao(input.tipo ?? 'tutor', 'tipo', TIPOS_USUARIO),
  };
}

export function dadosLogin(input) {
  objetoCom(input, ['email', 'senha']);
  if (typeof input.senha !== 'string' || input.senha.length < 1 || input.senha.length > 128) {
    throw new DadosInvalidos('Informe a senha.', { senha: 'obrigatório' });
  }
  return { email: emailValido(input.email), senha: input.senha };
}
