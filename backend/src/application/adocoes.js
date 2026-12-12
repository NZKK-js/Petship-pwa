import { Conflito, NaoEncontrado, Proibido } from '../domain/erros.js';
import { ESPECIES, dadosSolicitacao } from '../domain/pet.js';
import { ehUuid, opcao, pagina } from '../domain/validacao.js';
import { exigirPetDoResponsavel } from './pets.js';

export function casosDeUsoAdocoes({ pets, solicitacoes }) {
  return {
    vitrine(query) {
      return pets.vitrine({
        especie: opcao(query.especie, 'especie', ESPECIES, { obrigatorio: false }),
        pagina: pagina(query.page),
      });
    },

    async solicitar(usuario, petId, input) {
      const dados = dadosSolicitacao(input);
      if (!ehUuid(petId)) throw new NaoEncontrado('Animal não encontrado.');
      const pet = await pets.buscarDisponivelAdocao(petId);
      if (!pet) throw new NaoEncontrado('Animal não encontrado.');
      if (pet.responsavelId === usuario.id) throw new Proibido('Você é o responsável por este animal.');
      const solicitacao = await solicitacoes.criar({ petId, adotanteId: usuario.id, mensagem: dados.mensagem });
      if (!solicitacao) throw new Conflito('Você já solicitou a adoção deste animal.');
      return solicitacao;
    },

    async listarDoPet(usuario, petId) {
      const pet = await exigirPetDoResponsavel(pets, usuario, petId);
      return solicitacoes.listarDoPet(pet.id);
    },
  };
}
