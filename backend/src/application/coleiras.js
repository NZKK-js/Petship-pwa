import { NaoEncontrado } from '../domain/erros.js';
import { dadosLeitura, visaoPublica } from '../domain/pet.js';
import { ehUuid, pagina } from '../domain/validacao.js';
import { exigirPetDoResponsavel } from './pets.js';

const TOKEN_INVALIDO = 'Coleira não encontrada.';

export function casosDeUsoColeiras({ pets, coleiras, leituras, qr, notificador, urlPublica, registrarFalha = () => {} }) {
  const urlDoToken = (token) => `${urlPublica}/p/${token}`;

  async function coleiraAtivaPorToken(token) {
    if (!ehUuid(token)) throw new NaoEncontrado(TOKEN_INVALIDO);
    const coleira = await coleiras.buscarAtivaPorToken(token);
    if (!coleira) throw new NaoEncontrado(TOKEN_INVALIDO);
    return coleira;
  }

  return {
    async gerar(usuario, petId) {
      const pet = await exigirPetDoResponsavel(pets, usuario, petId);
      const { token } = await coleiras.substituir(pet.id);
      return { token, url: urlDoToken(token) };
    },

    async qrPng(usuario, petId) {
      const pet = await exigirPetDoResponsavel(pets, usuario, petId);
      const coleira = await coleiras.buscarAtivaDoPet(pet.id);
      if (!coleira) throw new NaoEncontrado('Este pet ainda não tem coleira.');
      return qr.png(urlDoToken(coleira.token));
    },

    async listarLeituras(usuario, petId, page) {
      const pet = await exigirPetDoResponsavel(pets, usuario, petId);
      return leituras.listarDoPet(pet.id, pagina(page));
    },

    async verPublico(token) {
      const { pet, alerta } = await coleiraAtivaPorToken(token);
      return visaoPublica(pet, alerta);
    },

    async registrarLeitura(token, input) {
      const dados = dadosLeitura(input);
      const { coleiraId, pet } = await coleiraAtivaPorToken(token);
      const leitura = await leituras.criar({ coleiraId, ...dados });

      notificador
        .notificar(pet.responsavelId, {
          titulo: `Alguém encontrou ${pet.nome}!`,
          corpo: dados.lat !== null ? 'A leitura veio com localização aproximada.' : 'Abra o Petship para ver a mensagem.',
          url: `/meus-pets/${pet.id}`,
        })
        .catch(registrarFalha);

      return { id: leitura.id, criadaEm: leitura.criadaEm };
    },
  };
}
