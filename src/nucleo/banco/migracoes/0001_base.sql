-- 0001 · Base do banco (ADR-042).
-- Schemas do Núcleo, papéis, controle de migrações e a auditoria (somente inclusão).

CREATE SCHEMA IF NOT EXISTS nucleo;
CREATE SCHEMA IF NOT EXISTS auditoria;

-- Papéis: a aplicação lê, inclui e altera; nunca apaga. Em bancos do Neon os papéis são
-- criados pela rotina de criação do banco; aqui só se garante que existem (idempotente).
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'elo_app') THEN
    CREATE ROLE elo_app NOLOGIN;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA nucleo, auditoria TO elo_app;
-- Tabelas futuras dos schemas: SELECT, INSERT e UPDATE, nunca DELETE.
ALTER DEFAULT PRIVILEGES IN SCHEMA nucleo GRANT SELECT, INSERT, UPDATE ON TABLES TO elo_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA auditoria GRANT SELECT, INSERT ON TABLES TO elo_app;

-- Migrações já aplicadas (o site recusa se o banco estiver atrás do código).
CREATE TABLE nucleo.migracoes_aplicadas (
  numero      integer     PRIMARY KEY,
  nome        text        NOT NULL,
  aplicada_em timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON nucleo.migracoes_aplicadas TO elo_app;

-- Auditoria: só aceita inclusão. Guarda colunas alteradas, nunca valores.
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
