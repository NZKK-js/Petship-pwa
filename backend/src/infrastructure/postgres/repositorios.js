import { urlDaFoto } from '../../domain/foto.js';
import { TAMANHO_PAGINA, VIOLACAO_UNICA, deslocamento, emTransacao } from './pool.js';

const num = (v) => (v === null || v === undefined ? null : Number(v));

const usuario = (r) => r && { id: r.id, nome: r.nome, email: r.email, tipo: r.tipo };

const pet = (r) =>
  r && {
    id: r.id,
    responsavelId: r.responsavel_id,
    nome: r.nome,
    especie: r.especie,
    porte: r.porte,
    descricao: r.descricao,
    foto: r.foto,
    fotoUrl: urlDaFoto(r.foto),
    disponivelAdocao: r.disponivel_adocao,
    criadoEm: r.criado_em,
  };

const alerta = (r) =>
  r && {
    id: r.id,
    petId: r.pet_id,
    descricao: r.descricao,
    lat: num(r.lat),
    lng: num(r.lng),
    status: r.status,
    criadoEm: r.criado_em,
    encerradoEm: r.encerrado_em,
  };

const semFoto = ({ foto, ...resto }) => resto;

// --- usuários e sessões ---
export function repositorioUsuarios(pool) {
  return {
    async buscarPorEmail(email) {
      const { rows } = await pool.query(
        'SELECT id, nome, email, tipo, senha_hash FROM usuarios WHERE lower(email) = lower($1)',
        [email],
      );
      return rows[0] ? { ...usuario(rows[0]), senhaHash: rows[0].senha_hash } : null;
    },

    async criar({ nome, email, tipo, senhaHash }) {
      try {
        const { rows } = await pool.query(
          `INSERT INTO usuarios (nome, email, tipo, senha_hash) VALUES ($1, $2, $3, $4)
           RETURNING id, nome, email, tipo`,
          [nome, email, tipo, senhaHash],
        );
        return usuario(rows[0]);
      } catch (erro) {
        if (erro.code === VIOLACAO_UNICA) return null;
        throw erro;
      }
    },
  };
}

export function repositorioSessoes(pool) {
  return {
    async criar({ hash, usuarioId, expiraEm }) {
      await pool.query('DELETE FROM sessoes WHERE usuario_id = $1 AND expira_em <= now()', [usuarioId]);
      await pool.query('INSERT INTO sessoes (token_hash, usuario_id, expira_em) VALUES ($1, $2, $3)', [
        hash,
        usuarioId,
        expiraEm,
      ]);
    },

    async buscarUsuario(hash) {
      const { rows } = await pool.query(
        `SELECT u.id, u.nome, u.email, u.tipo
           FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
          WHERE s.token_hash = $1 AND s.expira_em > now()`,
        [hash],
      );
      return usuario(rows[0]) ?? null;
    },

    async remover(hash) {
      await pool.query('DELETE FROM sessoes WHERE token_hash = $1', [hash]);
    },
  };
}

// --- pets, coleiras, leituras e alertas ---
export function repositorioPets(pool) {
  const colunas = 'p.id, p.responsavel_id, p.nome, p.especie, p.porte, p.descricao, p.foto, p.disponivel_adocao, p.criado_em';

  return {
    async listarDoResponsavel(responsavelId, pagina) {
      const { rows } = await pool.query(
        `SELECT ${colunas},
                EXISTS (SELECT 1 FROM alertas a WHERE a.pet_id = p.id AND a.status = 'ativo') AS perdido,
                (SELECT count(*) FROM leituras l JOIN coleiras c ON c.id = l.coleira_id WHERE c.pet_id = p.id)::int AS total_leituras
           FROM pets p
          WHERE p.responsavel_id = $1
          ORDER BY p.criado_em DESC, p.id
          LIMIT $2 OFFSET $3`,
        [responsavelId, TAMANHO_PAGINA, deslocamento(pagina)],
      );
      return rows.map((r) => ({ ...semFoto(pet(r)), perdido: r.perdido, totalLeituras: r.total_leituras }));
    },

    async buscarDoResponsavel(id, responsavelId) {
      const { rows } = await pool.query(
        `SELECT ${colunas},
                a.id AS alerta_id, a.descricao AS alerta_descricao, a.lat AS alerta_lat, a.lng AS alerta_lng,
                a.criado_em AS alerta_criado_em
           FROM pets p
           LEFT JOIN alertas a ON a.pet_id = p.id AND a.status = 'ativo'
          WHERE p.id = $1 AND p.responsavel_id = $2`,
        [id, responsavelId],
      );
      const r = rows[0];
      if (!r) return null;
      return {
        ...semFoto(pet(r)),
        alertaAtivo: r.alerta_id
          ? { id: r.alerta_id, descricao: r.alerta_descricao, lat: num(r.alerta_lat), lng: num(r.alerta_lng), criadoEm: r.alerta_criado_em }
          : null,
      };
    },

    async criar({ responsavelId, nome, especie, porte, descricao, foto, disponivelAdocao }) {
      const { rows } = await pool.query(
        `INSERT INTO pets (responsavel_id, nome, especie, porte, descricao, foto, disponivel_adocao)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, responsavel_id, nome, especie, porte, descricao, foto, disponivel_adocao, criado_em`,
        [responsavelId, nome, especie, porte, descricao, foto, disponivelAdocao],
      );
      return semFoto(pet(rows[0]));
    },

    async atualizar(id, responsavelId, { nome, especie, porte, descricao, disponivelAdocao }) {
      const { rows } = await pool.query(
        `UPDATE pets SET nome = $3, especie = $4, porte = $5, descricao = $6, disponivel_adocao = $7
          WHERE id = $1 AND responsavel_id = $2
          RETURNING id, responsavel_id, nome, especie, porte, descricao, foto, disponivel_adocao, criado_em`,
        [id, responsavelId, nome, especie, porte, descricao, disponivelAdocao],
      );
      return rows[0] ? semFoto(pet(rows[0])) : null;
    },

    async remover(id, responsavelId) {
      const { rows } = await pool.query(
        'DELETE FROM pets WHERE id = $1 AND responsavel_id = $2 RETURNING id, foto',
        [id, responsavelId],
      );
      return rows[0] ?? null;
    },

    async buscarDisponivelAdocao(id) {
      const { rows } = await pool.query(
        `SELECT ${colunas} FROM pets p WHERE p.id = $1 AND p.disponivel_adocao`,
        [id],
      );
      return pet(rows[0]) ?? null;
    },

    async vitrine({ especie, pagina }) {
      const { rows } = await pool.query(
        `SELECT p.id, p.nome, p.especie, p.porte, p.descricao, p.foto, u.nome AS ong
           FROM pets p JOIN usuarios u ON u.id = p.responsavel_id
          WHERE p.disponivel_adocao AND ($1::text IS NULL OR p.especie = $1)
          ORDER BY p.criado_em DESC, p.id
          LIMIT $2 OFFSET $3`,
        [especie, TAMANHO_PAGINA, deslocamento(pagina)],
      );
      return rows.map((r) => ({
        id: r.id,
        nome: r.nome,
        especie: r.especie,
        porte: r.porte,
        descricao: r.descricao,
        fotoUrl: urlDaFoto(r.foto),
        ong: r.ong,
      }));
    },
  };
}

export function repositorioColeiras(pool) {
  return {
    substituir(petId) {
      return emTransacao(pool, async (cliente) => {
        await cliente.query('SELECT id FROM pets WHERE id = $1 FOR UPDATE', [petId]);
        await cliente.query('UPDATE coleiras SET ativa = false WHERE pet_id = $1 AND ativa', [petId]);
        const { rows } = await cliente.query('INSERT INTO coleiras (pet_id) VALUES ($1) RETURNING token', [petId]);
        return { token: rows[0].token };
      });
    },

    async buscarAtivaDoPet(petId) {
      const { rows } = await pool.query('SELECT token FROM coleiras WHERE pet_id = $1 AND ativa', [petId]);
      return rows[0] ?? null;
    },

    async buscarAtivaPorToken(token) {
      const { rows } = await pool.query(
        `SELECT c.id AS coleira_id, p.id, p.responsavel_id, p.nome, p.especie, p.porte, p.foto,
                a.id AS alerta_id, a.descricao AS alerta_descricao
           FROM coleiras c
           JOIN pets p ON p.id = c.pet_id
           LEFT JOIN alertas a ON a.pet_id = p.id AND a.status = 'ativo'
          WHERE c.token = $1 AND c.ativa`,
        [token],
      );
      const r = rows[0];
      if (!r) return null;
      return {
        coleiraId: r.coleira_id,
        pet: { id: r.id, responsavelId: r.responsavel_id, nome: r.nome, especie: r.especie, porte: r.porte, foto: r.foto },
        alerta: r.alerta_id ? { id: r.alerta_id, descricao: r.alerta_descricao } : null,
      };
    },
  };
}

export function repositorioLeituras(pool) {
  return {
    async criar({ coleiraId, lat, lng, mensagem, contato }) {
      const { rows } = await pool.query(
        `INSERT INTO leituras (coleira_id, lat, lng, mensagem, contato) VALUES ($1, $2, $3, $4, $5)
         RETURNING id, criada_em`,
        [coleiraId, lat, lng, mensagem, contato],
      );
      return { id: rows[0].id, criadaEm: rows[0].criada_em };
    },

    async listarDoPet(petId, pagina) {
      const { rows } = await pool.query(
        `SELECT l.id, l.lat, l.lng, l.mensagem, l.contato, l.criada_em, c.ativa AS coleira_atual
           FROM leituras l JOIN coleiras c ON c.id = l.coleira_id
          WHERE c.pet_id = $1
          ORDER BY l.criada_em DESC, l.id
          LIMIT $2 OFFSET $3`,
        [petId, TAMANHO_PAGINA, deslocamento(pagina)],
      );
      return rows.map((r) => ({
        id: r.id,
        lat: num(r.lat),
        lng: num(r.lng),
        mensagem: r.mensagem,
        contato: r.contato,
        criadaEm: r.criada_em,
        coleiraAtual: r.coleira_atual,
      }));
    },
  };
}

export function repositorioAlertas(pool) {
  return {
    async criar(petId, { descricao, lat, lng }) {
      try {
        const { rows } = await pool.query(
          `INSERT INTO alertas (pet_id, descricao, lat, lng) VALUES ($1, $2, $3, $4)
           RETURNING id, pet_id, descricao, lat, lng, status, criado_em, encerrado_em`,
          [petId, descricao, lat, lng],
        );
        return alerta(rows[0]);
      } catch (erro) {
        if (erro.code === VIOLACAO_UNICA) return null;
        throw erro;
      }
    },

    async buscarDoResponsavel(id, responsavelId) {
      const { rows } = await pool.query(
        `SELECT a.id, a.pet_id, a.descricao, a.lat, a.lng, a.status, a.criado_em, a.encerrado_em
           FROM alertas a JOIN pets p ON p.id = a.pet_id
          WHERE a.id = $1 AND p.responsavel_id = $2`,
        [id, responsavelId],
      );
      return alerta(rows[0]) ?? null;
    },

    async encerrar(id) {
      const { rows } = await pool.query(
        `UPDATE alertas SET status = 'encontrado', encerrado_em = now() WHERE id = $1
         RETURNING id, pet_id, descricao, lat, lng, status, criado_em, encerrado_em`,
        [id],
      );
      return alerta(rows[0]);
    },

    async proximos({ lat, lng, raioKm, pagina }) {
      const { rows } = await pool.query(
        `WITH ref AS (SELECT $1::float8 AS lat, $2::float8 AS lng, $3::float8 AS raio),
         candidatos AS (
           SELECT a.id, a.descricao, a.lat, a.lng, a.criado_em, p.nome, p.especie, p.porte, p.foto,
                  6371 * acos(least(1, greatest(-1,
                    cos(radians(ref.lat)) * cos(radians(a.lat::float8)) * cos(radians(a.lng::float8) - radians(ref.lng)) +
                    sin(radians(ref.lat)) * sin(radians(a.lat::float8))))) AS distancia_km
             FROM alertas a JOIN pets p ON p.id = a.pet_id CROSS JOIN ref
            WHERE a.status = 'ativo'
              AND a.lat BETWEEN ref.lat - ref.raio / 111.045 AND ref.lat + ref.raio / 111.045
              AND a.lng BETWEEN ref.lng - ref.raio / (111.045 * greatest(cos(radians(ref.lat)), 0.01))
                            AND ref.lng + ref.raio / (111.045 * greatest(cos(radians(ref.lat)), 0.01))
         )
         SELECT candidatos.* FROM candidatos, ref
          WHERE distancia_km <= ref.raio
          ORDER BY distancia_km, id
          LIMIT $4 OFFSET $5`,
        [lat, lng, raioKm, TAMANHO_PAGINA, deslocamento(pagina)],
      );
      return rows.map((r) => ({
        id: r.id,
        descricao: r.descricao,
        lat: num(r.lat),
        lng: num(r.lng),
        criadoEm: r.criado_em,
        distanciaKm: Math.round(Number(r.distancia_km) * 10) / 10,
        pet: { nome: r.nome, especie: r.especie, porte: r.porte, fotoUrl: urlDaFoto(r.foto) },
      }));
    },
  };
}

// --- adoção e push ---
export function repositorioSolicitacoes(pool) {
  return {
    async criar({ petId, adotanteId, mensagem }) {
      try {
        const { rows } = await pool.query(
          `INSERT INTO solicitacoes_adocao (pet_id, adotante_id, mensagem) VALUES ($1, $2, $3)
           RETURNING id, criada_em`,
          [petId, adotanteId, mensagem],
        );
        return { id: rows[0].id, criadaEm: rows[0].criada_em };
      } catch (erro) {
        if (erro.code === VIOLACAO_UNICA) return null;
        throw erro;
      }
    },

    async listarDoPet(petId) {
      const { rows } = await pool.query(
        `SELECT s.id, s.mensagem, s.criada_em, u.nome, u.email
           FROM solicitacoes_adocao s JOIN usuarios u ON u.id = s.adotante_id
          WHERE s.pet_id = $1
          ORDER BY s.criada_em DESC
          LIMIT 100`,
        [petId],
      );
      return rows.map((r) => ({
        id: r.id,
        mensagem: r.mensagem,
        criadaEm: r.criada_em,
        adotante: { nome: r.nome, email: r.email },
      }));
    },
  };
}

export function repositorioInscricoesPush(pool) {
  return {
    async salvar({ usuarioId, endpoint, p256dh, auth }) {
      await pool.query(
        `INSERT INTO push_inscricoes (usuario_id, endpoint, p256dh, auth) VALUES ($1, $2, $3, $4)
         ON CONFLICT (endpoint) DO UPDATE SET usuario_id = EXCLUDED.usuario_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth`,
        [usuarioId, endpoint, p256dh, auth],
      );
    },

    async remover(usuarioId, endpoint) {
      await pool.query('DELETE FROM push_inscricoes WHERE usuario_id = $1 AND endpoint = $2', [usuarioId, endpoint]);
    },

    async listarDoUsuario(usuarioId) {
      const { rows } = await pool.query(
        'SELECT endpoint, p256dh, auth FROM push_inscricoes WHERE usuario_id = $1 LIMIT 20',
        [usuarioId],
      );
      return rows;
    },

    async removerPorEndpoint(endpoint) {
      await pool.query('DELETE FROM push_inscricoes WHERE endpoint = $1', [endpoint]);
    },
  };
}
