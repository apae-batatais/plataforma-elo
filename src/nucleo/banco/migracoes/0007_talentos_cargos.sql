-- 0006 · Talentos, entrega T2 (ADR-042): cargos, características, nível esperado e perguntas do fit cultural.
-- Mesmo schema "talentos" da T1. Sem dado pessoal (nada aqui é de candidato).
-- As respostas do candidato e a aderência calculada ficam para a migração da T3 (dependem de "candidaturas").
-- Nenhuma regra de negócio mora aqui: só integridade (NOT NULL, UNIQUE, CHECK, chave estrangeira).

CREATE TABLE talentos.cargos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  nome      text NOT NULL,
  descricao text
);
CREATE UNIQUE INDEX cargos_nome_unico ON talentos.cargos (lower(nome));

CREATE TABLE talentos.caracteristicas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  nome text NOT NULL
);
CREATE UNIQUE INDEX caracteristicas_nome_unico ON talentos.caracteristicas (lower(nome));

CREATE TABLE talentos.caracteristicas_cargo (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  cargo_id          text NOT NULL REFERENCES talentos.cargos(id),
  caracteristica_id text NOT NULL REFERENCES talentos.caracteristicas(id),
  nivel_esperado    integer NOT NULL CHECK (nivel_esperado BETWEEN 1 AND 5),
  UNIQUE (cargo_id, caracteristica_id)
);

CREATE TABLE talentos.perguntas_fit (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  caracteristica_id text NOT NULL REFERENCES talentos.caracteristicas(id),
  texto             text NOT NULL,
  escala_max        integer NOT NULL DEFAULT 5 CHECK (escala_max = 5)
);
