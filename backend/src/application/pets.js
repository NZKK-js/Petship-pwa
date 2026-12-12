import { NaoEncontrado } from '../domain/erros.js';
import { extensaoDaFoto } from '../domain/foto.js';
import { dadosPet } from '../domain/pet.js';
import { ehUuid, pagina } from '../domain/validacao.js';

export async function exigirPetDoResponsavel(pets, usuario, petId) {
  if (!ehUuid(petId)) throw new NaoEncontrado('Pet não encontrado.');
  const pet = await pets.buscarDoResponsavel(petId, usuario.id);
  if (!pet) throw new NaoEncontrado('Pet não encontrado.');
  return pet;
}

export function casosDeUsoPets({ pets, coleiras, fotos }) {
  return {
    listar(usuario, page) {
      return pets.listarDoResponsavel(usuario.id, pagina(page));
    },

    async cadastrar(usuario, input, foto) {
      const dados = dadosPet(input, usuario);
      const extensao = foto ? extensaoDaFoto(foto) : null;
      const nomeFoto = foto ? await fotos.salvar(foto, extensao) : null;
      try {
        return await pets.criar({ ...dados, responsavelId: usuario.id, foto: nomeFoto });
      } catch (erro) {
        if (nomeFoto) await fotos.remover(nomeFoto);
        throw erro;
      }
    },

    async detalhar(usuario, petId) {
      const pet = await exigirPetDoResponsavel(pets, usuario, petId);
      const coleira = await coleiras.buscarAtivaDoPet(pet.id);
      return { ...pet, coleiraAtiva: Boolean(coleira), coleiraToken: coleira?.token ?? null };
    },

    async atualizar(usuario, petId, input) {
      await exigirPetDoResponsavel(pets, usuario, petId);
      return pets.atualizar(petId, usuario.id, dadosPet(input, usuario));
    },

    async remover(usuario, petId) {
      await exigirPetDoResponsavel(pets, usuario, petId);
      const removido = await pets.remover(petId, usuario.id);
      if (removido?.foto) await fotos.remover(removido.foto);
    },
  };
}
