-- 0002 · Tabelas do Núcleo (ADR-042, entrega 2).
-- Uma tabela por aba de hoje, com as mesmas colunas e nomes (em minúsculas, com "_"), tipos próprios
-- (date, boolean, integer, timestamptz), chaves e comentários de sigilo.
-- Todas têm as colunas de controle e a coluna "ordem" (posição de inclusão, para listar na ordem em que foi gravado).
-- O papel da aplicação (elo_app) lê, inclui e altera; nunca apaga (privilégios padrão da migração 0001).
-- Nenhuma regra de negócio mora aqui: só integridade (NOT NULL, UNIQUE, CHECK, chave estrangeira).

CREATE TABLE nucleo.unidades (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  codigo text NOT NULL UNIQUE,
  nome   text NOT NULL
);

CREATE TABLE nucleo.areas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  codigo text NOT NULL UNIQUE,
  nome   text NOT NULL
);

CREATE TABLE nucleo.servicos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  codigo  text NOT NULL UNIQUE,
  nome    text NOT NULL,
  eixo    text CHECK (eixo IN ('assistencia_social','educacao','saude')),
  unidade text NOT NULL,
  area    text,
  vagas   integer,
  inicio  date,
  fim     date
);
COMMENT ON COLUMN nucleo.servicos.eixo IS 'Não é mais preenchido (o serviço se liga à área); mantido por compatibilidade.';

CREATE TABLE nucleo.pessoas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  nome            text NOT NULL,
  nome_social     text,
  data_nascimento date,
  cpf             text,
  nis             text,
  email           text,
  telefone        text,
  cidade          text,
  bairro          text
);
COMMENT ON COLUMN nucleo.pessoas.data_nascimento IS 'sigilo: pessoal';
COMMENT ON COLUMN nucleo.pessoas.cpf IS 'sigilo: pessoal';
COMMENT ON COLUMN nucleo.pessoas.nis IS 'sigilo: pessoal';
COMMENT ON COLUMN nucleo.pessoas.telefone IS 'sigilo: pessoal';
COMMENT ON COLUMN nucleo.pessoas.bairro IS 'sigilo: pessoal';

CREATE TABLE nucleo.papeis (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  pessoa_id text NOT NULL REFERENCES nucleo.pessoas (id),
  papel     text NOT NULL CHECK (papel IN ('atendido','familiar','colaborador','voluntario','doador','parceiro')),
  inicio    date,
  fim       date
);

CREATE TABLE nucleo.vinculos_familiares (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  pessoa_id          text NOT NULL REFERENCES nucleo.pessoas (id),
  relacionado_id     text NOT NULL REFERENCES nucleo.pessoas (id),
  parentesco         text NOT NULL,
  responsavel_legal  boolean NOT NULL DEFAULT false,
  cuidador_principal boolean NOT NULL DEFAULT false,
  inicio             date,
  fim                date
);

CREATE TABLE nucleo.vinculos_servico (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  pessoa_id    text NOT NULL REFERENCES nucleo.pessoas (id),
  servico      text NOT NULL,
  entrada      date,
  saida        date,
  motivo_saida text
);

CREATE TABLE nucleo.usuarios (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  email     text NOT NULL,
  pessoa_id text
);

CREATE TABLE nucleo.perfis (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  codigo    text NOT NULL UNIQUE,
  nome      text NOT NULL,
  descricao text
);

CREATE TABLE nucleo.perfil_permissoes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  perfil    text NOT NULL,
  permissao text NOT NULL
);

CREATE TABLE nucleo.atribuicoes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  usuario_email text NOT NULL,
  perfil        text NOT NULL,
  escopo_tipo   text NOT NULL CHECK (escopo_tipo IN ('global','unidade','area','servico')),
  escopo        text,
  inicio        date,
  fim           date
);

CREATE TABLE nucleo.encarregados (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  nome      text NOT NULL,
  tipo      text NOT NULL CHECK (tipo IN ('fisica','juridica')),
  documento text NOT NULL,
  email     text NOT NULL,
  inicio    date,
  fim       date
);
COMMENT ON COLUMN nucleo.encarregados.documento IS 'sigilo: pessoal';

CREATE TABLE nucleo.credenciais (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  instituicao    text NOT NULL,
  servico        text NOT NULL CHECK (servico IN ('instagram')),
  conta          text,
  valor_cifrado  text,
  vence_em       text,
  situacao       text NOT NULL CHECK (situacao IN ('conectada','expirando','expirada','desconectada')),
  conectado_por  text,
  conectado_em   text
);
COMMENT ON COLUMN nucleo.credenciais.valor_cifrado IS 'sigilo: sensivel';
COMMENT ON COLUMN nucleo.credenciais.conectado_por IS 'sigilo: pessoal';

CREATE TABLE nucleo.feriados (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  data date NOT NULL,
  nome text NOT NULL
);
