-- 0004 · Parcerias (ADR-042, entrega 5).
-- Uma tabela por aba de hoje, com as mesmas colunas e nomes, no schema "parcerias".
-- Nenhuma regra de negócio mora aqui: só integridade (NOT NULL, UNIQUE, CHECK, chave estrangeira).
-- Sem dado pessoal: valores de termos, vagas e equipe por função.

CREATE SCHEMA IF NOT EXISTS parcerias;
GRANT USAGE ON SCHEMA parcerias TO elo_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA parcerias GRANT SELECT, INSERT, UPDATE ON TABLES TO elo_app;

CREATE TABLE parcerias.termos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  parceiro      text NOT NULL,
  numero        text,
  objeto        text,
  tipo          text CHECK (tipo IN ('colaboracao','fomento','convenio','acordo_cooperacao','outro')),
  tipo_descricao text,
  inicio        date,
  fim           date,
  situacao      text NOT NULL CHECK (situacao IN ('em_vigor','encerrado','rascunho')),
  unidade_meta  text,
  recursos_proprios numeric,
  limite_ocupacao   numeric,
  projeto_origem_id text,
  projeto_origem_codigo text
);

CREATE TABLE parcerias.termo_servicos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  termo_id text NOT NULL REFERENCES parcerias.termos(id),
  servico   text NOT NULL,
  inicio    date,
  fim       date,
  vagas_oferecidas numeric,
  vagas_custeadas  numeric
);

CREATE TABLE parcerias.termo_fontes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  termo_id text NOT NULL REFERENCES parcerias.termos(id),
  nome      text NOT NULL,
  forma     text NOT NULL CHECK (forma IN ('global','per_capita')),
  valor_inicial numeric,
  per_capita    numeric,
  periodicidade text CHECK (periodicidade IN ('mensal','anual')),
  cronograma    text NOT NULL CHECK (cronograma IN ('iguais','digitado')),
  recursos_proprios numeric,
  permite_remanejar boolean NOT NULL
);

CREATE TABLE parcerias.termo_fonte_parcelas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  fonte_id text NOT NULL REFERENCES parcerias.termo_fontes(id),
  mes       text NOT NULL CHECK (mes ~ '^[0-9]{4}-[0-9]{2}$'),
  valor     numeric NOT NULL
);

CREATE TABLE parcerias.termo_fonte_categorias (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  fonte_id  text NOT NULL REFERENCES parcerias.termo_fontes(id),
  categoria text NOT NULL,
  valor     numeric NOT NULL
);

CREATE TABLE parcerias.aportes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  termo_id  text NOT NULL REFERENCES parcerias.termos(id),
  fonte_id  text NOT NULL REFERENCES parcerias.termo_fontes(id),
  tipo      text NOT NULL CHECK (tipo IN ('aditivo','emenda','suplementacao','outro')),
  registrado_em date NOT NULL,
  inicio    date NOT NULL,
  fim       date NOT NULL,
  valor     numeric NOT NULL,
  cronograma text NOT NULL CHECK (cronograma IN ('iguais','digitado')),
  categoria text,
  descricao text
);

CREATE TABLE parcerias.aporte_parcelas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  aporte_id text NOT NULL REFERENCES parcerias.aportes(id),
  mes       text NOT NULL CHECK (mes ~ '^[0-9]{4}-[0-9]{2}$'),
  valor     numeric NOT NULL
);

CREATE TABLE parcerias.termo_equipe (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  termo_id text NOT NULL REFERENCES parcerias.termos(id),
  funcao    text NOT NULL,
  pessoas   numeric NOT NULL,
  horas_semanais numeric NOT NULL
);

CREATE TABLE parcerias.metas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  termo_id  text NOT NULL REFERENCES parcerias.termos(id),
  servico   text,
  descricao text NOT NULL,
  unidade   text NOT NULL,
  quantidade numeric,
  quantidade_texto text,
  fonte_numero text NOT NULL CHECK (fonte_numero IN ('manual','vinculos_ativos','indice_cuidado','reavaliacao_em_dia'))
);
