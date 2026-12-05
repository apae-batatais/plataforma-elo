-- 0005 · Requisições (ADR-042, entrega 6).
-- Uma tabela por aba de hoje, com as mesmas colunas e nomes, no schema "requisicoes".
-- Nenhuma regra de negócio mora aqui: só integridade (NOT NULL, UNIQUE, CHECK, chave estrangeira).
-- Dados pessoais: requisicoes.requisitante e requisitante_nome, eventos.usuario, veiculo_manutencoes.feita_por,
-- veiculo_usos.registrado_por, anexos.nome; anexos.arquivo_id é sensível (foto ou vídeo pode mostrar pessoas).
-- Em "itens", "ordem" já é a posição do item no pedido; a posição de inclusão se chama "ordem_inclusao".
-- "eventos" é o histórico: só inclusão, sem colunas de controle, como "auditoria.eventos".

CREATE SCHEMA IF NOT EXISTS requisicoes;
GRANT USAGE ON SCHEMA requisicoes TO elo_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA requisicoes GRANT SELECT, INSERT, UPDATE ON TABLES TO elo_app;

CREATE TABLE requisicoes.tipos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  nome       text NOT NULL,
  categoria  text NOT NULL CHECK (categoria IN ('material','servico')),
  formulario text NOT NULL CHECK (formulario IN ('materiais','ti','mobiliario','manutencao','espaco','veiculo')),
  perfil_responsavel text NOT NULL,
  prazo_aprovacao    numeric NOT NULL,
  prazo_atendimento  numeric NOT NULL,
  descricao  text,
  areas      text,
  grupos     text,
  anexos     text
);

CREATE TABLE requisicoes.catalogo_itens (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  tipo_id    text NOT NULL REFERENCES requisicoes.tipos(id),
  descricao  text NOT NULL,
  unidade    text NOT NULL
);

CREATE TABLE requisicoes.requisicoes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  numero     text NOT NULL UNIQUE,
  tipo_id    text NOT NULL REFERENCES requisicoes.tipos(id),
  requisitante      text NOT NULL,
  requisitante_nome text NOT NULL,
  area       text NOT NULL,
  grupo_id   text,
  grupo_nome text,
  situacao   text NOT NULL CHECK (situacao IN ('enviada','devolvida','aprovada','recusada','em_atendimento','atendida','atendida_parcial','cancelada')),
  aprovacao  text NOT NULL CHECK (aprovacao IN ('coordenacao','diretoria')),
  detalhes   jsonb,
  observacao text,
  enviada_em   timestamptz NOT NULL,
  decidida_em  timestamptz,
  decidida_por text,
  recebida_em  timestamptz,
  recebida_por text,
  concluida_em timestamptz,
  executada_por text,
  projeto_id text,
  projeto_codigo text,
  projeto_titulo text,
  atividade_id   text,
  atividade_descricao text,
  valor_estimado numeric,
  valor_gasto    numeric
);

CREATE TABLE requisicoes.centros (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  requisicao_id text NOT NULL REFERENCES requisicoes.requisicoes(id),
  servico    text NOT NULL,
  percentual numeric NOT NULL
);

CREATE TABLE requisicoes.itens (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem_inclusao bigint GENERATED ALWAYS AS IDENTITY,
  requisicao_id text NOT NULL REFERENCES requisicoes.requisicoes(id),
  ordem      numeric NOT NULL,
  quantidade numeric NOT NULL,
  unidade    text NOT NULL,
  descricao  text NOT NULL,
  catalogo_id text REFERENCES requisicoes.catalogo_itens(id),
  atendido   numeric
);

CREATE TABLE requisicoes.eventos (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  requisicao_id text NOT NULL REFERENCES requisicoes.requisicoes(id),
  em            timestamptz NOT NULL,
  usuario       text NOT NULL,
  acao          text NOT NULL,
  de            text,
  para          text NOT NULL,
  comentario    text
);
REVOKE UPDATE ON requisicoes.eventos FROM elo_app; -- o padrão do schema dá UPDATE; o histórico só recebe inclusão

CREATE TABLE requisicoes.parametros (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  chave text NOT NULL UNIQUE,
  valor numeric NOT NULL
);

CREATE TABLE requisicoes.anexos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  requisicao_id text NOT NULL REFERENCES requisicoes.requisicoes(id),
  tipo       text NOT NULL CHECK (tipo IN ('foto','video')),
  arquivo_id text NOT NULL,
  nome       text NOT NULL,
  mime       text NOT NULL,
  tamanho    numeric NOT NULL,
  duracao    numeric
);

CREATE TABLE requisicoes.espacos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  nome       text NOT NULL,
  local      text,
  capacidade numeric NOT NULL
);

CREATE TABLE requisicoes.espaco_indisponibilidades (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  espaco_id  text NOT NULL REFERENCES requisicoes.espacos(id),
  inicio     date NOT NULL,
  fim        date NOT NULL,
  motivo     text NOT NULL
);

CREATE TABLE requisicoes.feriados (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  data       date NOT NULL,
  nome       text NOT NULL
);

CREATE TABLE requisicoes.veiculos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  nome       text NOT NULL,
  placa      text NOT NULL,
  capacidade numeric NOT NULL
);

CREATE TABLE requisicoes.veiculo_manutencoes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  veiculo_id text NOT NULL REFERENCES requisicoes.veiculos(id),
  data_prevista date NOT NULL,
  feita_em   date,
  feita_por  text
);

CREATE TABLE requisicoes.veiculo_usos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  requisicao_id text NOT NULL REFERENCES requisicoes.requisicoes(id),
  resultado  text NOT NULL CHECK (resultado IN ('sem_problema','com_problema')),
  problema   text,
  km_saida   numeric NOT NULL,
  km_volta   numeric NOT NULL,
  registrado_por text NOT NULL,
  registrado_em  timestamptz NOT NULL
);

CREATE TABLE requisicoes.resumos_enviados (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  dia     date NOT NULL UNIQUE,
  pessoas numeric NOT NULL
);
