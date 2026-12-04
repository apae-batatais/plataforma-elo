-- 0003 · Base de Conhecimento (ADR-042, entrega 4).
-- Uma tabela por aba de hoje, com as mesmas colunas e nomes, no schema "conhecimento".
-- Toda tabela tem as colunas de controle e uma coluna de posição de inclusão (para listar na ordem em que foi gravado).
-- Em "perguntas", "ordem" já é a posição da pergunta na publicação; a posição de inclusão se chama "ordem_inclusao".
-- Nenhuma regra de negócio mora aqui: só integridade (NOT NULL, UNIQUE, CHECK, chave estrangeira).

CREATE SCHEMA IF NOT EXISTS conhecimento;
GRANT USAGE ON SCHEMA conhecimento TO elo_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA conhecimento GRANT SELECT, INSERT, UPDATE ON TABLES TO elo_app;

CREATE TABLE conhecimento.categorias (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  codigo text NOT NULL UNIQUE,
  nome   text NOT NULL
);

CREATE TABLE conhecimento.publicacoes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  titulo        text NOT NULL,
  categoria     text NOT NULL,
  resumo        text,
  corpo         text,
  anexo_id      text,
  anexo_nome    text,
  anexo_mime    text,
  anexo_tamanho integer,
  publico_tipo  text NOT NULL CHECK (publico_tipo IN ('todos','perfil','area')),
  publico_valor text,
  exige_ciencia boolean NOT NULL,
  tem_teste     boolean NOT NULL,
  edicao        integer NOT NULL,
  edicao_em     timestamptz,
  situacao      text NOT NULL CHECK (situacao IN ('rascunho','publicada','arquivada')),
  autor         text NOT NULL,
  autor_nome    text NOT NULL,
  publicada_em  timestamptz
);
COMMENT ON COLUMN conhecimento.publicacoes.anexo_id IS 'sigilo: sensivel';
COMMENT ON COLUMN conhecimento.publicacoes.autor IS 'sigilo: pessoal';
COMMENT ON COLUMN conhecimento.publicacoes.autor_nome IS 'sigilo: pessoal';

CREATE TABLE conhecimento.ciencias (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  publicacao_id text NOT NULL REFERENCES conhecimento.publicacoes(id),
  edicao        integer NOT NULL,
  usuario       text NOT NULL,
  registrada_em timestamptz NOT NULL
);
COMMENT ON COLUMN conhecimento.ciencias.usuario IS 'sigilo: pessoal';

CREATE TABLE conhecimento.perguntas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem_inclusao bigint GENERATED ALWAYS AS IDENTITY,
  publicacao_id text NOT NULL REFERENCES conhecimento.publicacoes(id),
  edicao        integer NOT NULL,
  ordem         integer NOT NULL,
  texto         text NOT NULL,
  opcoes        jsonb NOT NULL,
  correta       integer NOT NULL
);
COMMENT ON COLUMN conhecimento.perguntas.correta IS 'sigilo: sensivel';

CREATE TABLE conhecimento.tentativas_teste (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  publicacao_id text NOT NULL REFERENCES conhecimento.publicacoes(id),
  edicao        integer NOT NULL,
  usuario       text NOT NULL,
  feita_em      timestamptz NOT NULL,
  acertos       integer NOT NULL,
  total         integer NOT NULL,
  aprovada      boolean NOT NULL
);
COMMENT ON COLUMN conhecimento.tentativas_teste.usuario IS 'sigilo: pessoal';

CREATE TABLE conhecimento.curtidas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  publicacao_id text NOT NULL REFERENCES conhecimento.publicacoes(id),
  usuario       text NOT NULL
);
COMMENT ON COLUMN conhecimento.curtidas.usuario IS 'sigilo: pessoal';

CREATE TABLE conhecimento.comentarios (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  publicacao_id text NOT NULL REFERENCES conhecimento.publicacoes(id),
  usuario       text NOT NULL,
  usuario_nome  text NOT NULL,
  texto         text NOT NULL,
  escondido_por text,
  escondido_em  timestamptz
);
COMMENT ON COLUMN conhecimento.comentarios.usuario IS 'sigilo: pessoal';
COMMENT ON COLUMN conhecimento.comentarios.usuario_nome IS 'sigilo: pessoal';
COMMENT ON COLUMN conhecimento.comentarios.escondido_por IS 'sigilo: pessoal';

CREATE TABLE conhecimento.envios (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  publicacao_id    text NOT NULL REFERENCES conhecimento.publicacoes(id),
  edicao           integer NOT NULL,
  assunto          text NOT NULL,
  destinatarios    text,
  proxima_tentativa timestamptz NOT NULL,
  situacao         text NOT NULL CHECK (situacao IN ('pendente','enviado','falhou','cancelado')),
  tentativas       integer NOT NULL,
  enviado_em       timestamptz,
  erro             text
);
COMMENT ON COLUMN conhecimento.envios.destinatarios IS 'sigilo: pessoal';
