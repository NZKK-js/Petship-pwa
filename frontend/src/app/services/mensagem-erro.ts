import { HttpErrorResponse } from '@angular/common/http';

export function mensagemDeErro(erro: unknown, padrao = 'Algo deu errado. Tente novamente.'): string {
  if (erro instanceof HttpErrorResponse) {
    if (erro.status === 0) {
      return navigator.onLine
        ? 'Não foi possível falar com o servidor. Tente novamente.'
        : 'Você está offline. Esta ação precisa de internet.';
    }
    const mensagem = erro.error?.erro?.mensagem;
    if (typeof mensagem === 'string') return mensagem;
  }
  return padrao;
}
