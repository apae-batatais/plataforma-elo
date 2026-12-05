-- 0007 · Comunicação (ADR-042, entrega 7).
-- Uma tabela por aba de hoje, com as mesmas colunas e nomes, no schema "comunicacao".
-- Nenhuma regra de negócio mora aqui: só integridade (NOT NULL, UNIQUE, CHECK, chave estrangeira).
-- Dados pessoais: pedidos.solicitante, solicitante_nome e imagem_confirmada_por; eventos.usuario; anexos.nome;
-- contatos.nome e email; envios.destinatarios. anexos.arquivo_id é sensível (a foto pode mostrar pessoas).
-- "eventos" é o histórico dos pedidos (aba Historico): só inclusão, sem colunas de controle.

CREATE SCHEMA IF NOT EXISTS comunicacao;
GRANT USAGE ON SCHEMA comunicacao TO elo_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA comunicacao GRANT SELECT, INSERT, UPDATE ON TABLES TO elo_app;

CREATE TABLE comunicacao.calendario (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  tema       text NOT NULL,
  tipo_data  text NOT NULL CHECK (tipo_data IN ('exata','periodo')),
  inicio     date NOT NULL,
  fim        date NOT NULL,
  tipos      text NOT NULL,
  observacao text
);

CREATE TABLE comunicacao.pedidos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  numero            text NOT NULL UNIQUE,
  solicitante       text NOT NULL,
  solicitante_nome  text NOT NULL,
  area              text NOT NULL,
  calendario_id     text REFERENCES comunicacao.calendario(id),
  calendario_tema   text,
  tipo_peca  text NOT NULL CHECK (tipo_peca IN ('post_instagram','reel_instagram','release','artigo','entrevista')),
  titulo     text NOT NULL,
  descricao  text NOT NULL,
  data_desejada date NOT NULL,
  urgente    boolean NOT NULL,
  imagem_confirmada_em  timestamptz,
  imagem_confirmada_por text,
  link_video text,
  situacao   text NOT NULL CHECK (situacao IN ('aguardando_revisao','em_revisao','devolvido','aguardando_aprovacao','aprovado','agendado','publicado','realizada','recusado','cancelado','juntado')),
  juntado_a  text, -- número do pedido principal (COM-AAAA-NNNN), não o id
  enviado_em    timestamptz NOT NULL,
  agendado_para timestamptz,
  destinatarios jsonb,
  link_publicacao text,
  publicado_em  timestamptz,
  envio_automatico boolean NOT NULL,
  servico    text,
  publicacao_automatica boolean,
  projeto_id text,
  projeto_codigo text
);
COMMENT ON COLUMN comunicacao.pedidos.solicitante IS 'sigilo: pessoal';
COMMENT ON COLUMN comunicacao.pedidos.solicitante_nome IS 'sigilo: pessoal';
COMMENT ON COLUMN comunicacao.pedidos.imagem_confirmada_por IS 'sigilo: pessoal';

CREATE TABLE comunicacao.eventos (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  pedido_id  text NOT NULL REFERENCES comunicacao.pedidos(id),
  em         timestamptz NOT NULL,
  usuario    text NOT NULL,
  acao       text NOT NULL,
  de         text,
  para       text NOT NULL,
  comentario text
);
REVOKE UPDATE ON comunicacao.eventos FROM elo_app; -- o padrão do schema dá UPDATE; o histórico só recebe inclusão
COMMENT ON COLUMN comunicacao.eventos.usuario IS 'sigilo: pessoal';

CREATE TABLE comunicacao.publicacoes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  pedido_id  text NOT NULL REFERENCES comunicacao.pedidos(id),
  tipo       text NOT NULL CHECK (tipo IN ('post','reel','carrossel')),
  prevista_para timestamptz NOT NULL,
  situacao   text NOT NULL CHECK (situacao IN ('pendente','publicando','publicada','falhou','cancelada')),
  tentativas integer NOT NULL,
  proxima_tentativa timestamptz,
  container_id text,
  post_id    text,
  link       text,
  erro       text,
  publicada_em timestamptz,
  codigo_midia text,
  midia_vence_em timestamptz,
  alcance    numeric,
  curtidas   numeric,
  comentarios numeric,
  salvamentos numeric,
  metricas_em timestamptz,
  metricas_aviso text
);

CREATE TABLE comunicacao.anexos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  pedido_id  text NOT NULL REFERENCES comunicacao.pedidos(id),
  tipo       text NOT NULL CHECK (tipo IN ('foto','documento','video')),
  arquivo_id text NOT NULL,
  nome       text NOT NULL,
  mime       text NOT NULL,
  tamanho    numeric NOT NULL
);
COMMENT ON COLUMN comunicacao.anexos.arquivo_id IS 'sigilo: sensivel';
COMMENT ON COLUMN comunicacao.anexos.nome IS 'sigilo: pessoal';

CREATE TABLE comunicacao.contatos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  nome    text NOT NULL,
  veiculo text,
  email   text NOT NULL
);
COMMENT ON COLUMN comunicacao.contatos.nome IS 'sigilo: pessoal';
COMMENT ON COLUMN comunicacao.contatos.email IS 'sigilo: pessoal';

CREATE TABLE comunicacao.grupos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  nome text NOT NULL
);

CREATE TABLE comunicacao.contato_grupos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  contato_id text NOT NULL REFERENCES comunicacao.contatos(id),
  grupo_id   text NOT NULL REFERENCES comunicacao.grupos(id)
);

CREATE TABLE comunicacao.parametros (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  chave text NOT NULL UNIQUE,
  valor numeric NOT NULL
);

CREATE TABLE comunicacao.envios (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  pedido_id  text NOT NULL, -- id do pedido, ou "resumo" nos resumos diários à equipe (sem pedido); por isso sem chave estrangeira
  tipo       text NOT NULL CHECK (tipo IN ('release','artigo','aviso','lembrete')),
  assunto    text NOT NULL,
  destinatarios text,
  previsto_para timestamptz NOT NULL,
  proxima_tentativa timestamptz NOT NULL,
  situacao   text NOT NULL CHECK (situacao IN ('pendente','enviado','falhou','cancelado')),
  tentativas integer NOT NULL,
  enviado_em timestamptz,
  erro       text,
  modelo     text,
  origem     text
);
COMMENT ON COLUMN comunicacao.envios.destinatarios IS 'sigilo: pessoal';
