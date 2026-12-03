-- 0001 · Banco da rede, da Operadora (ADR-042, entrega 3).
-- Cadastro das instituições e de quem administra a rede, com a auditoria da rede (só inclusão).
-- Não guarda dado de pessoa atendida, folha nem orçamento de nenhuma instituição (ADR-012).
-- Mesmas convenções do Núcleo: colunas de controle, "ordem", tipos próprios, nada é apagado.

CREATE SCHEMA IF NOT EXISTS nucleo;
CREATE SCHEMA IF NOT EXISTS auditoria;
CREATE SCHEMA IF NOT EXISTS rede;

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'elo_app') THEN
    CREATE ROLE elo_app NOLOGIN;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA nucleo, auditoria, rede TO elo_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA rede GRANT SELECT, INSERT, UPDATE ON TABLES TO elo_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA auditoria GRANT SELECT, INSERT ON TABLES TO elo_app;

-- Migrações já aplicadas (mesma tabela dos bancos das instituições).
CREATE TABLE nucleo.migracoes_aplicadas (
  numero      integer     PRIMARY KEY,
  nome        text        NOT NULL,
  aplicada_em timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON nucleo.migracoes_aplicadas TO elo_app;

CREATE TABLE auditoria.eventos (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ocorrido_em timestamptz NOT NULL,
  usuario     text        NOT NULL,
  acao        text        NOT NULL CHECK (acao IN ('leitura','inclusao','alteracao','encerramento','exportacao','entrada','estrutura')),
  entidade    text        NOT NULL,
  registro_id text,
  detalhes    jsonb
);
GRANT SELECT, INSERT ON auditoria.eventos TO elo_app;

CREATE TABLE rede.instituicoes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  codigo                   text NOT NULL UNIQUE,
  nome                     text NOT NULL,
  nome_completo            text,
  dominio                  text NOT NULL,
  enderecos                text,
  situacao                 text NOT NULL CHECK (situacao IN ('preparacao','ativa','suspensa')),
  planilhas                text NOT NULL,
  pasta                    text,
  administradores_iniciais text,
  remetente_email          text,
  unidades                 text,
  banco_projeto            text,
  banco_conexao            text
);
COMMENT ON COLUMN rede.instituicoes.banco_conexao IS 'Sigilo: sensível. Endereço de conexão do banco da instituição, cifrado (AES-256-GCM); nunca vai para tela, log nem auditoria.';
COMMENT ON COLUMN rede.instituicoes.administradores_iniciais IS 'Sigilo: pessoal.';

CREATE TABLE rede.administradores (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  email text NOT NULL,
  nome  text NOT NULL
);
COMMENT ON COLUMN rede.administradores.email IS 'Sigilo: pessoal.';
COMMENT ON COLUMN rede.administradores.nome IS 'Sigilo: pessoal.';
