-- 0009 · Projetos (ADR-042, entrega 8).
-- Uma tabela por aba de hoje, com as mesmas colunas e nomes, no schema "projetos".
-- Nenhuma regra de negócio mora aqui: só integridade (NOT NULL, UNIQUE, CHECK, chave estrangeira).
-- Dados pessoais (e-mails de uso interno): projetos.proponente e responsavel; portas.aberta_por; pareceres.parecerista;
-- decisoes.decisor; projeto_equipe.email; atividades.responsavel; riscos.dono; problemas.dono e aberto_por;
-- pedidos_mudanca.pedido_por, diretoria_por e decidido_por; relatorios.enviado_por; licoes.registrado_por;
-- encerramento.feito_por; indicadores_medidos.registrado_por; eventos.usuario.
-- "eventos" é o histórico dos projetos (aba HistoricoProjetos): só inclusão, sem colunas de controle.
-- Em "marco_logico", "ordem" já é a posição do item no nível; a posição de inclusão se chama "ordem_inclusao".

CREATE SCHEMA IF NOT EXISTS projetos;
GRANT USAGE ON SCHEMA projetos TO elo_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA projetos GRANT SELECT, INSERT, UPDATE ON TABLES TO elo_app;

CREATE TABLE projetos.projetos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  codigo text NOT NULL UNIQUE,
  titulo text NOT NULL,
  resumo text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('interno','financiado','captacao')),
  porte text NOT NULL CHECK (porte IN ('enxuto','completo')),
  etapa text NOT NULL CHECK (etapa IN ('rascunho','aguardando_responsavel','ideia','em_porta','fase_1','fase_2','fase_3','implementacao','encerramento','encerrado','parado','cancelado')),
  proponente text NOT NULL,
  responsavel text,
  servico text,
  valor_estimado numeric,
  inicio_previsto date,
  fim_previsto date,
  valor_aprovado numeric,
  termo_id text,
  termo_nome text,
  encerramento_iniciado_em date,
  serie_evento text,
  data_evento date,
  meta_receita numeric,
  fonte_receita_id text,
  fonte_receita_nome text
);
COMMENT ON COLUMN projetos.projetos.proponente IS 'sigilo: pessoal';
COMMENT ON COLUMN projetos.projetos.responsavel IS 'sigilo: pessoal';

CREATE TABLE projetos.portas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  projeto_id text NOT NULL REFERENCES projetos.projetos(id),
  tipo text NOT NULL CHECK (tipo IN ('ideia','termo','plano','encerramento')),
  situacao text NOT NULL CHECK (situacao IN ('aberta','aguardando_alcada','decidida')),
  valor_considerado numeric,
  exige_alcada boolean NOT NULL,
  pareceres_exigidos text,
  aberta_em timestamptz NOT NULL,
  aberta_por text NOT NULL,
  resultado text CHECK (resultado IN ('seguir','ajustar','parar'))
);
COMMENT ON COLUMN projetos.portas.aberta_por IS 'sigilo: pessoal';

CREATE TABLE projetos.pareceres (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  porta_id text NOT NULL REFERENCES projetos.portas(id),
  projeto_id text NOT NULL REFERENCES projetos.projetos(id),
  tipo text NOT NULL CHECK (tipo IN ('tecnico','financeiro','juridico')),
  parecerista text NOT NULL,
  resultado text NOT NULL CHECK (resultado IN ('satisfatorio','com_ressalvas','insatisfatorio')),
  texto text,
  em timestamptz NOT NULL
);
COMMENT ON COLUMN projetos.pareceres.parecerista IS 'sigilo: pessoal';

CREATE TABLE projetos.decisoes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  porta_id text NOT NULL REFERENCES projetos.portas(id),
  projeto_id text NOT NULL REFERENCES projetos.projetos(id),
  nivel text NOT NULL CHECK (nivel IN ('diretoria','alcada')),
  decisor text NOT NULL,
  decisao text NOT NULL CHECK (decisao IN ('seguir','ajustar','parar')),
  justificativa text NOT NULL,
  em timestamptz NOT NULL
);
COMMENT ON COLUMN projetos.decisoes.decisor IS 'sigilo: pessoal';

CREATE TABLE projetos.config_projetos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  chave text NOT NULL UNIQUE,
  valor text
);

CREATE TABLE projetos.eventos (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  projeto_id text NOT NULL REFERENCES projetos.projetos(id),
  em         timestamptz NOT NULL,
  usuario    text NOT NULL,
  acao       text NOT NULL,
  comentario text
);
REVOKE UPDATE ON projetos.eventos FROM elo_app; -- o padrão do schema dá UPDATE; o histórico só recebe inclusão
COMMENT ON COLUMN projetos.eventos.usuario IS 'sigilo: pessoal';

CREATE TABLE projetos.projeto_documentos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  projeto_id text NOT NULL REFERENCES projetos.projetos(id),
  tipo text NOT NULL,
  numero integer NOT NULL CHECK (numero >= 1),
  conteudo text NOT NULL,
  situacao text NOT NULL CHECK (situacao IN ('rascunho','aprovado','substituido')),
  pronto boolean NOT NULL
);

CREATE TABLE projetos.marco_logico (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem_inclusao bigint GENERATED ALWAYS AS IDENTITY,
  projeto_id text NOT NULL REFERENCES projetos.projetos(id),
  nivel text NOT NULL CHECK (nivel IN ('impacto','objetivo','resultado','atividade')),
  ordem integer NOT NULL CHECK (ordem >= 1),
  descricao text NOT NULL,
  indicador text,
  fonte_verificacao text,
  pressuposto text,
  acima text,
  fonte_numero text NOT NULL CHECK (fonte_numero IN ('manual','vinculos_ativos','indice_cuidado','reavaliacao_em_dia')),
  servico_id text,
  servico_nome text,
  meta numeric
);

CREATE TABLE projetos.indicadores_medidos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  projeto_id text NOT NULL REFERENCES projetos.projetos(id),
  item_id text NOT NULL,
  data date NOT NULL,
  valor numeric,
  base integer NOT NULL CHECK (base >= 0),
  motivo text CHECK (motivo IN ('poucos_casos','sem_dados','indisponivel')),
  origem text NOT NULL CHECK (origem IN ('relatorio','encerramento','manual')),
  registrado_por text NOT NULL
);
COMMENT ON COLUMN projetos.indicadores_medidos.registrado_por IS 'sigilo: pessoal';

CREATE TABLE projetos.riscos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  projeto_id text NOT NULL REFERENCES projetos.projetos(id),
  descricao text NOT NULL,
  probabilidade text NOT NULL CHECK (probabilidade IN ('baixo','medio','alto')),
  impacto text NOT NULL CHECK (impacto IN ('baixo','medio','alto')),
  resposta text,
  dono text,
  situacao text NOT NULL CHECK (situacao IN ('aberto','encerrado'))
);
COMMENT ON COLUMN projetos.riscos.dono IS 'sigilo: pessoal';

CREATE TABLE projetos.projeto_equipe (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  projeto_id text NOT NULL REFERENCES projetos.projetos(id),
  email text NOT NULL,
  funcao text NOT NULL,
  inicio date NOT NULL,
  fim date
);
COMMENT ON COLUMN projetos.projeto_equipe.email IS 'sigilo: pessoal';

CREATE TABLE projetos.atividades (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  projeto_id text NOT NULL REFERENCES projetos.projetos(id),
  descricao text NOT NULL,
  responsavel text NOT NULL,
  inicio_previsto date NOT NULL,
  fim_previsto date NOT NULL,
  inicio_real date,
  fim_real date,
  situacao text NOT NULL CHECK (situacao IN ('a_fazer','em_andamento','concluida','cancelada')),
  peso numeric
);
COMMENT ON COLUMN projetos.atividades.responsavel IS 'sigilo: pessoal';

CREATE TABLE projetos.projeto_orcamento (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  projeto_id text NOT NULL REFERENCES projetos.projetos(id),
  categoria text NOT NULL,
  descricao text NOT NULL,
  valor_planejado numeric NOT NULL CHECK (valor_planejado >= 0),
  fonte text,
  versao_termo integer
);

CREATE TABLE projetos.ligacoes_projeto (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  projeto_id text NOT NULL REFERENCES projetos.projetos(id),
  app text NOT NULL CHECK (app IN ('parcerias','orcamento','requisicoes','avaliacao','comunicacao','termo','fonte_receita','requisicao','pedido_comunicacao')),
  referencia_id text NOT NULL,
  nome text NOT NULL,
  ligado_em timestamptz NOT NULL
);

CREATE TABLE projetos.problemas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  projeto_id text NOT NULL REFERENCES projetos.projetos(id),
  descricao text NOT NULL,
  gravidade text NOT NULL CHECK (gravidade IN ('baixo','medio','alto')),
  dono text,
  aberto_em date NOT NULL,
  aberto_por text NOT NULL,
  solucao text,
  resolvido_em date
);
COMMENT ON COLUMN projetos.problemas.dono IS 'sigilo: pessoal';
COMMENT ON COLUMN projetos.problemas.aberto_por IS 'sigilo: pessoal';

CREATE TABLE projetos.pedidos_mudanca (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  projeto_id text NOT NULL REFERENCES projetos.projetos(id),
  tipo text NOT NULL CHECK (tipo IN ('prazo','custo','escopo')),
  alvo text,
  atual text NOT NULL,
  proposto text NOT NULL,
  variacao numeric,
  limite numeric,
  variacao_total numeric,
  limite_total numeric,
  dentro_tolerancia boolean NOT NULL,
  exige_alcada boolean NOT NULL,
  justificativa text NOT NULL,
  pedido_por text NOT NULL,
  pedido_em timestamptz NOT NULL,
  situacao text NOT NULL CHECK (situacao IN ('aplicada','pendente','aguardando_alcada','aprovada','recusada')),
  diretoria_por text,
  decidido_por text,
  decidido_em timestamptz,
  decisao_justificativa text,
  versao_termo_base integer NOT NULL CHECK (versao_termo_base >= 1),
  versao_termo_nova integer
);
COMMENT ON COLUMN projetos.pedidos_mudanca.pedido_por IS 'sigilo: pessoal';
COMMENT ON COLUMN projetos.pedidos_mudanca.diretoria_por IS 'sigilo: pessoal';
COMMENT ON COLUMN projetos.pedidos_mudanca.decidido_por IS 'sigilo: pessoal';

CREATE TABLE projetos.relatorios (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  projeto_id text NOT NULL REFERENCES projetos.projetos(id),
  periodo_inicio date NOT NULL,
  periodo_fim date NOT NULL,
  planejado_pct numeric NOT NULL CHECK (planejado_pct BETWEEN 0 AND 100),
  realizado_pct numeric NOT NULL CHECK (realizado_pct BETWEEN 0 AND 100),
  orcamento_total numeric,
  gasto_realizado numeric,
  atividades_atrasadas integer NOT NULL CHECK (atividades_atrasadas >= 0),
  problemas_abertos integer NOT NULL CHECK (problemas_abertos >= 0),
  fora_tolerancia boolean NOT NULL,
  situacao_calculada text NOT NULL CHECK (situacao_calculada IN ('verde','amarelo','vermelho')),
  situacao text NOT NULL CHECK (situacao IN ('verde','amarelo','vermelho')),
  justificativa text,
  texto text NOT NULL,
  enviado_por text NOT NULL,
  enviado_em timestamptz NOT NULL
);
COMMENT ON COLUMN projetos.relatorios.enviado_por IS 'sigilo: pessoal';

CREATE TABLE projetos.licoes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  projeto_id text NOT NULL REFERENCES projetos.projetos(id),
  categoria text NOT NULL CHECK (categoria IN ('planejamento','execucao','financeiro','pessoas','parceiros','outra')),
  o_que_aconteceu text NOT NULL,
  fazer_diferente text NOT NULL,
  registrado_por text NOT NULL,
  registrado_em timestamptz NOT NULL
);
COMMENT ON COLUMN projetos.licoes.registrado_por IS 'sigilo: pessoal';

CREATE TABLE projetos.encerramento (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  projeto_id text NOT NULL REFERENCES projetos.projetos(id),
  item text NOT NULL CHECK (item IN ('resultado_evento','contratual','financeiro','administrativo','relatorio_final','transicao','sustentabilidade')),
  feito boolean NOT NULL,
  data date,
  feito_por text,
  texto text
);
COMMENT ON COLUMN projetos.encerramento.feito_por IS 'sigilo: pessoal';
