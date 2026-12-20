-- 0003 · Registro central de acessos e entrada pelo endereço único (ADR-052, proposta #424, entrega 2).
-- Só guarda: quem decide o acesso é a tabela de usuários da própria instituição. Nada é apagado: acesso encerrado fica ativo = FALSE.

CREATE TABLE rede.acessos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  email       text NOT NULL,
  instituicao text NOT NULL,
  origem      text NOT NULL CHECK (origem IN ('cadastro','administrador_inicial'))
);
CREATE UNIQUE INDEX acessos_email_instituicao_ativo ON rede.acessos (email, instituicao) WHERE ativo;
CREATE INDEX acessos_email ON rede.acessos (email);
COMMENT ON COLUMN rede.acessos.email IS 'Sigilo: pessoal.';

ALTER TABLE rede.instituicoes ADD COLUMN entrada_por_dominio boolean NOT NULL DEFAULT true;
-- Instituição sem domínio de e-mail próprio entra só por cadastro (ADR-052).
ALTER TABLE rede.instituicoes ALTER COLUMN dominio DROP NOT NULL;
