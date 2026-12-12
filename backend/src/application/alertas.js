import { Conflito, NaoEncontrado } from '../domain/erros.js';
import { coordenadas, raioKm } from '../domain/localizacao.js';
import { dadosAlerta, dadosEncerramento } from '../domain/pet.js';
import { ehUuid, pagina } from '../domain/validacao.js';
import { exigirPetDoResponsavel } from './pets.js';

export function casosDeUsoAlertas({ pets, alertas }) {
  return {
    async criar(usuario, petId, input) {
      const pet = await exigirPetDoResponsavel(pets, usuario, petId);
      const alerta = await alertas.criar(pet.id, dadosAlerta(input));
      if (!alerta) throw new Conflito('Este pet já tem um alerta de perdido ativo.');
      return alerta;
    },

    async encerrar(usuario, alertaId, input) {
      dadosEncerramento(input);
      if (!ehUuid(alertaId)) throw new NaoEncontrado('Alerta não encontrado.');
      const alerta = await alertas.buscarDoResponsavel(alertaId, usuario.id);
      if (!alerta) throw new NaoEncontrado('Alerta não encontrado.');
      if (alerta.status !== 'ativo') throw new Conflito('Este alerta já foi encerrado.');
      return alertas.encerrar(alerta.id);
    },

    proximos(query) {
      const { lat, lng } = coordenadas(query.lat, query.lng, { obrigatorio: true });
      return alertas.proximos({ lat, lng, raioKm: raioKm(query.raioKm), pagina: pagina(query.page) });
    },
  };
}
