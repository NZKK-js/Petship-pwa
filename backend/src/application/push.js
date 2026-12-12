import { dadosInscricao } from '../domain/push.js';
import { DadosInvalidos } from '../domain/erros.js';
import { objetoCom } from '../domain/validacao.js';

export function casosDeUsoPush({ inscricoes, chavePublica }) {
  return {
    chavePublica: () => ({ chavePublica }),

    async inscrever(usuario, input) {
      const dados = dadosInscricao(input);
      await inscricoes.salvar({ usuarioId: usuario.id, ...dados });
    },

    async cancelar(usuario, input) {
      objetoCom(input, ['endpoint']);
      if (typeof input.endpoint !== 'string' || input.endpoint.length > 1000) {
        throw new DadosInvalidos('endpoint inválido.', { endpoint: 'formato' });
      }
      await inscricoes.remover(usuario.id, input.endpoint);
    },
  };
}
