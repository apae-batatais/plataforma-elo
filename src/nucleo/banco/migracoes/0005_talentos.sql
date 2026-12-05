-- 0004 · Talentos, entrega T1 (ADR-042, ADR-041): conta do candidato, currículo e arquivo enviado.
-- Schema próprio "talentos", sem chave estrangeira para o Núcleo (candidato não é pessoa do Cadastro Único).
-- O papel da aplicação recebe SELECT, INSERT e UPDATE, nunca DELETE: o banco também garante "nada é apagado".
-- Nenhuma regra de negócio mora aqui: só integridade (NOT NULL, UNIQUE, CHECK, chave estrangeira).

CREATE SCHEMA IF NOT EXISTS talentos;
GRANT USAGE ON SCHEMA talentos TO elo_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA talentos GRANT SELECT, INSERT, UPDATE ON TABLES TO elo_app;

CREATE TABLE talentos.candidatos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  nome                text NOT NULL,
  email               text,
  senha_hash          text,
  confirmado          boolean NOT NULL,
  ultima_atividade_em timestamptz NOT NULL,
  anonimizado_em      timestamptz
);
-- E-mail único dentro da instituição (cada instituição tem o próprio banco), sem diferenciar maiúscula e minúscula.
CREATE UNIQUE INDEX candidatos_email_unico ON talentos.candidatos (lower(email)) WHERE email IS NOT NULL AND email <> '';
COMMENT ON COLUMN talentos.candidatos.nome IS 'sigilo: pessoal';
COMMENT ON COLUMN talentos.candidatos.email IS 'sigilo: sensivel';
COMMENT ON COLUMN talentos.candidatos.senha_hash IS 'sigilo: sensivel';

CREATE TABLE talentos.tokens_candidato (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  candidato_id text NOT NULL REFERENCES talentos.candidatos(id),
  tipo         text NOT NULL CHECK (tipo IN ('confirmacao_email','redefinir_senha')),
  token_hash   text NOT NULL UNIQUE,
  expira_em    timestamptz NOT NULL,
  usado_em     timestamptz
);
COMMENT ON COLUMN talentos.tokens_candidato.token_hash IS 'sigilo: sensivel';

CREATE TABLE talentos.curriculos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  candidato_id text NOT NULL UNIQUE REFERENCES talentos.candidatos(id),
  resumo   text,
  telefone text,
  cidade   text
);
COMMENT ON COLUMN talentos.curriculos.resumo IS 'sigilo: pessoal';
COMMENT ON COLUMN talentos.curriculos.telefone IS 'sigilo: pessoal';
COMMENT ON COLUMN talentos.curriculos.cidade IS 'sigilo: pessoal';

CREATE TABLE talentos.formacoes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  candidato_id       text NOT NULL REFERENCES talentos.candidatos(id),
  curso              text,
  instituicao_ensino text,
  nivel              text NOT NULL CHECK (nivel IN ('fundamental','medio','tecnico','graduacao','pos_graduacao')),
  situacao           text NOT NULL CHECK (situacao IN ('concluido','cursando','interrompido')),
  inicio             date,
  fim                date
);
COMMENT ON COLUMN talentos.formacoes.curso IS 'sigilo: pessoal';
COMMENT ON COLUMN talentos.formacoes.instituicao_ensino IS 'sigilo: pessoal';

CREATE TABLE talentos.experiencias (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  candidato_id text NOT NULL REFERENCES talentos.candidatos(id),
  empresa      text,
  cargo        text,
  atividades   text,
  inicio       date,
  fim          date
);
COMMENT ON COLUMN talentos.experiencias.empresa IS 'sigilo: pessoal';
COMMENT ON COLUMN talentos.experiencias.cargo IS 'sigilo: pessoal';
COMMENT ON COLUMN talentos.experiencias.atividades IS 'sigilo: pessoal';

CREATE TABLE talentos.arquivos_curriculo (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  candidato_id  text NOT NULL REFERENCES talentos.candidatos(id),
  drive_id      text,
  nome_original text,
  tipo          text NOT NULL CHECK (tipo IN ('pdf','doc','docx')),
  tamanho_bytes integer NOT NULL CHECK (tamanho_bytes > 0 AND tamanho_bytes <= 5242880),
  enviado_em    timestamptz NOT NULL,
  apagado_em    timestamptz
);
COMMENT ON COLUMN talentos.arquivos_curriculo.drive_id IS 'sigilo: pessoal';
COMMENT ON COLUMN talentos.arquivos_curriculo.nome_original IS 'sigilo: pessoal';
