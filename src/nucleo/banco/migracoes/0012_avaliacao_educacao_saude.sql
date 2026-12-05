-- 0012 · Avaliação, Educação e Saúde (ADR-042, entrega 10).
-- Uma tabela por aba de hoje, mesmas colunas e nomes, em três schemas (um por planilha de hoje, como os dados sensíveis
-- de atendidos já eram guardados separados): avaliacao_assistencia, avaliacao_saude e avaliacao_educacao.
-- Nenhuma regra de negócio mora aqui: só integridade (NOT NULL, CHECK de valores aceitos, chave estrangeira dentro do schema).
-- Dados pessoais e sensíveis ficam marcados em COMMENT ("sigilo: pessoal" ou "sigilo: sensivel"). O papel da aplicação
-- (elo_app) não tem DELETE: nada é apagado.

CREATE SCHEMA IF NOT EXISTS avaliacao_assistencia;
GRANT USAGE ON SCHEMA avaliacao_assistencia TO elo_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA avaliacao_assistencia GRANT SELECT, INSERT, UPDATE ON TABLES TO elo_app;
CREATE TABLE avaliacao_assistencia.avaliacoes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  iniciais text NOT NULL,
  nascimento date NOT NULL,
  sexo text NOT NULL CHECK (sexo IN ('F','M')),
  prontuario text,
  servico text NOT NULL,
  servico_nome text NOT NULL,
  data_avaliacao date NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('Inicial','Acompanhamento anual')),
  evolucao_usuario text NOT NULL CHECK (evolucao_usuario IN ('Regrediu','Manteve','Melhorou')),
  evolucao_familia text NOT NULL CHECK (evolucao_familia IN ('Regrediu','Manteve','Melhorou')),
  cuidador text NOT NULL,
  bpc text NOT NULL CHECK (bpc IN ('Sim','Não')),
  mae_solo text NOT NULL CHECK (mae_solo IN ('Sim','Não')),
  rede_apoio text NOT NULL CHECK (rede_apoio IN ('Sim','Não')),
  cuidador_idoso text NOT NULL CHECK (cuidador_idoso IN ('Sim','Não')),
  nucleo_mais_pcd text NOT NULL CHECK (nucleo_mais_pcd IN ('Sim','Não')),
  adultos_30 text NOT NULL CHECK (adultos_30 IN ('Sim','Não')),
  isolamento text NOT NULL CHECK (isolamento IN ('Sim','Não')),
  enfermagem text NOT NULL CHECK (enfermagem IN ('Sim','Não')),
  grau_deficiencia text NOT NULL CHECK (grau_deficiencia IN ('Leve','Moderada','Grave','Não se aplica')),
  grau_dependencia text NOT NULL CHECK (grau_dependencia IN ('I','II','III')),
  ostomia text NOT NULL CHECK (ostomia IN ('Sim','Não')),
  ostomia_tipo text,
  transporte text NOT NULL CHECK (transporte IN ('Comum','Rampa','Cadeirante')),
  barreiras text NOT NULL,
  observacoes text,
  profissional text,
  registro_profissional text,
  motivo_retirada text
);

CREATE TABLE avaliacao_assistencia.instrumentos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  codigo text NOT NULL,
  versao_instrumento integer NOT NULL CHECK (versao_instrumento > 0),
  eixo text NOT NULL CHECK (eixo IN ('assistencia','educacao','saude')),
  nome text NOT NULL,
  dominios text NOT NULL,
  itens text NOT NULL,
  faixas text NOT NULL
);

CREATE TABLE avaliacao_assistencia.aplicacoes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  pessoa_id text NOT NULL,
  instrumento text NOT NULL,
  instrumento_versao integer NOT NULL CHECK (instrumento_versao > 0),
  servico text NOT NULL,
  servico_nome text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('Inicial','Anual')),
  data date NOT NULL,
  situacao text NOT NULL CHECK (situacao IN ('aberta','fechada')),
  corrige text REFERENCES avaliacao_assistencia.aplicacoes(id),
  profissional text,
  registro_profissional text,
  justificativa text,
  motivo_desistencia text
);

CREATE TABLE avaliacao_assistencia.respostas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  aplicacao_id text NOT NULL REFERENCES avaliacao_assistencia.aplicacoes(id),
  item integer NOT NULL CHECK (item > 0),
  valor text NOT NULL
);

CREATE TABLE avaliacao_assistencia.ligacoes_pessoa (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  avaliacao_id text NOT NULL REFERENCES avaliacao_assistencia.avaliacoes(id),
  pessoa_id text NOT NULL
);

CREATE SCHEMA IF NOT EXISTS avaliacao_saude;
GRANT USAGE ON SCHEMA avaliacao_saude TO elo_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA avaliacao_saude GRANT SELECT, INSERT, UPDATE ON TABLES TO elo_app;
CREATE TABLE avaliacao_saude.instrumentos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  codigo text NOT NULL,
  versao_instrumento integer NOT NULL,
  nome text NOT NULL,
  definicao text NOT NULL
);

CREATE TABLE avaliacao_saude.aplicacoes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  pessoa_id text NOT NULL,
  instrumento text NOT NULL,
  versao_instrumento integer NOT NULL,
  servico text NOT NULL,
  servico_nome text NOT NULL,
  periodo_inicio date NOT NULL,
  periodo_fim date NOT NULL,
  data_ingresso date NOT NULL,
  situacao text NOT NULL CHECK (situacao IN ('aberta','fechada')),
  corrige text REFERENCES avaliacao_saude.aplicacoes(id),
  profissional text,
  funcao text,
  data_assinatura date,
  ciente_por text,
  ciente_em text,
  justificativa text,
  motivo_desistencia text
);

CREATE TABLE avaliacao_saude.respostas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  aplicacao_id text NOT NULL REFERENCES avaliacao_saude.aplicacoes(id),
  item integer NOT NULL,
  valor integer NOT NULL
);

CREATE SCHEMA IF NOT EXISTS avaliacao_educacao;
GRANT USAGE ON SCHEMA avaliacao_educacao TO elo_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA avaliacao_educacao GRANT SELECT, INSERT, UPDATE ON TABLES TO elo_app;
CREATE TABLE avaliacao_educacao.instrumentos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  codigo text NOT NULL,
  versao_instrumento integer NOT NULL,
  nome text NOT NULL,
  referenciais text,
  definicao text NOT NULL
);

CREATE TABLE avaliacao_educacao.aplicacoes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  pessoa_id text NOT NULL,
  instrumento text NOT NULL,
  instrumento_versao integer NOT NULL,
  servico text NOT NULL,
  periodo_inicio date,
  periodo_fim date,
  data_ingresso date,
  situacao text NOT NULL CHECK (situacao IN ('aberta','fechada')),
  corrige text REFERENCES avaliacao_educacao.aplicacoes(id),
  profissional text,
  funcao text,
  data_assinatura date,
  ciente_por text,
  ciente_em date,
  justificativa text,
  motivo_desistencia text
);

CREATE TABLE avaliacao_educacao.respostas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  aplicacao_id text NOT NULL REFERENCES avaliacao_educacao.aplicacoes(id),
  item integer NOT NULL,
  valor integer NOT NULL
);


COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.iniciais IS 'sigilo: pessoal';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.nascimento IS 'sigilo: pessoal';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.sexo IS 'sigilo: pessoal';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.prontuario IS 'sigilo: pessoal';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.cuidador IS 'sigilo: pessoal';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.bpc IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.mae_solo IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.rede_apoio IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.cuidador_idoso IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.nucleo_mais_pcd IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.isolamento IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.enfermagem IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.grau_deficiencia IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.grau_dependencia IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.ostomia IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.ostomia_tipo IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.barreiras IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.observacoes IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.evolucao_usuario IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_assistencia.avaliacoes.evolucao_familia IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_assistencia.aplicacoes.pessoa_id IS 'sigilo: pessoal';
COMMENT ON COLUMN avaliacao_assistencia.aplicacoes.profissional IS 'sigilo: pessoal';
COMMENT ON COLUMN avaliacao_assistencia.aplicacoes.registro_profissional IS 'sigilo: pessoal';
COMMENT ON COLUMN avaliacao_assistencia.aplicacoes.justificativa IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_assistencia.respostas.valor IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_assistencia.ligacoes_pessoa.pessoa_id IS 'sigilo: pessoal';
COMMENT ON COLUMN avaliacao_saude.aplicacoes.pessoa_id IS 'sigilo: pessoal';
COMMENT ON COLUMN avaliacao_saude.aplicacoes.justificativa IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_saude.respostas.valor IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_educacao.aplicacoes.pessoa_id IS 'sigilo: pessoal';
COMMENT ON COLUMN avaliacao_educacao.aplicacoes.profissional IS 'sigilo: pessoal';
COMMENT ON COLUMN avaliacao_educacao.aplicacoes.justificativa IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_educacao.aplicacoes.motivo_desistencia IS 'sigilo: sensivel';
COMMENT ON COLUMN avaliacao_educacao.respostas.valor IS 'sigilo: sensivel';
