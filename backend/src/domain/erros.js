export class ErroDeDominio extends Error {
  constructor(mensagem, campos) {
    super(mensagem);
    this.name = new.target.name;
    if (campos) this.campos = campos;
  }
}

export class DadosInvalidos extends ErroDeDominio {}

export class NaoEncontrado extends ErroDeDominio {}

export class NaoAutenticado extends ErroDeDominio {}

export class Proibido extends ErroDeDominio {}

export class Conflito extends ErroDeDominio {}
