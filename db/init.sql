CREATE TABLE IF NOT EXISTS usuarios (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome        varchar(80)  NOT NULL,
  email       varchar(254) NOT NULL,
  senha_hash  text         NOT NULL,
  tipo        varchar(5)   NOT NULL CHECK (tipo IN ('tutor', 'ong')),
  criado_em   timestamptz  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS usuarios_email_uk ON usuarios (lower(email));

CREATE TABLE IF NOT EXISTS sessoes (
  token_hash  bytea       PRIMARY KEY,
  usuario_id  uuid        NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  expira_em   timestamptz NOT NULL,
  criada_em   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessoes_usuario_idx ON sessoes (usuario_id);

CREATE TABLE IF NOT EXISTS pets (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  responsavel_id     uuid         NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  nome               varchar(60)  NOT NULL,
  especie            varchar(5)   NOT NULL CHECK (especie IN ('cao', 'gato', 'outro')),
  porte              varchar(7)   CHECK (porte IN ('pequeno', 'medio', 'grande')),
  descricao          varchar(500),
  foto               varchar(64),
  disponivel_adocao  boolean      NOT NULL DEFAULT false,
  criado_em          timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pets_responsavel_idx ON pets (responsavel_id, criado_em DESC);
CREATE INDEX IF NOT EXISTS pets_adocao_idx ON pets (especie, criado_em DESC) WHERE disponivel_adocao;

CREATE TABLE IF NOT EXISTS coleiras (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id     uuid        NOT NULL REFERENCES pets (id) ON DELETE CASCADE,
  token      uuid        NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  ativa      boolean     NOT NULL DEFAULT true,
  criada_em  timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS coleiras_uma_ativa_uk ON coleiras (pet_id) WHERE ativa;

CREATE TABLE IF NOT EXISTS alertas (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id        uuid          NOT NULL REFERENCES pets (id) ON DELETE CASCADE,
  descricao     varchar(300),
  lat           numeric(6, 3) NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng           numeric(7, 3) NOT NULL CHECK (lng BETWEEN -180 AND 180),
  status        varchar(10)   NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'encontrado')),
  criado_em     timestamptz   NOT NULL DEFAULT now(),
  encerrado_em  timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS alertas_um_ativo_uk ON alertas (pet_id) WHERE status = 'ativo';
CREATE INDEX IF NOT EXISTS alertas_ativos_geo_idx ON alertas (lat, lng) WHERE status = 'ativo';

CREATE TABLE IF NOT EXISTS leituras (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coleira_id  uuid          NOT NULL REFERENCES coleiras (id) ON DELETE CASCADE,
  lat         numeric(6, 3) CHECK (lat BETWEEN -90 AND 90),
  lng         numeric(7, 3) CHECK (lng BETWEEN -180 AND 180),
  mensagem    varchar(300),
  contato     varchar(120),
  criada_em   timestamptz   NOT NULL DEFAULT now(),
  CHECK ((lat IS NULL) = (lng IS NULL))
);
CREATE INDEX IF NOT EXISTS leituras_coleira_idx ON leituras (coleira_id, criada_em DESC);

CREATE TABLE IF NOT EXISTS solicitacoes_adocao (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id       uuid        NOT NULL REFERENCES pets (id) ON DELETE CASCADE,
  adotante_id  uuid        NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  mensagem     varchar(500),
  criada_em    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (pet_id, adotante_id)
);

CREATE TABLE IF NOT EXISTS push_inscricoes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id  uuid          NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  endpoint    varchar(1000) NOT NULL UNIQUE,
  p256dh      varchar(200)  NOT NULL,
  auth        varchar(200)  NOT NULL,
  criada_em   timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_inscricoes_usuario_idx ON push_inscricoes (usuario_id);
