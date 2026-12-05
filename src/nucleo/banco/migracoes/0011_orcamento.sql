-- 0011 · Orçamento (ADR-042, entrega 9).
-- Uma tabela por aba de hoje, com as mesmas colunas e nomes, em três schemas (um por planilha de hoje):
--   orcamento_folha (folha e cedidos: salários, valores e lotação são dados pessoais), orcamento (previsão, rateio,
--   plano de contas) e orcamento_execucao (tesouraria, realizado, reserva, histórico).
-- Nenhuma regra de negócio mora aqui: só integridade (NOT NULL, CHECK de valores aceitos, chave estrangeira dentro do schema).
-- Dados pessoais ficam marcados em COMMENT ("sigilo: pessoal"); a separação em schema próprio permite restringir a folha.
-- Meses no formato AAAA-MM continuam texto (com CHECK do formato); datas viram date, valores numeric.

CREATE SCHEMA IF NOT EXISTS orcamento_folha;
GRANT USAGE ON SCHEMA orcamento_folha TO elo_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA orcamento_folha GRANT SELECT, INSERT, UPDATE ON TABLES TO elo_app;
CREATE TABLE orcamento_folha.funcionarios (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  ficha text,
  colaborador text,
  cargo text NOT NULL,
  departamento text,
  carga_horaria numeric,
  inicio date NOT NULL,
  desligamento date,
  observacao text,
  contrato text CHECK (contrato IN ('indeterminado','determinado')),
  mes_ferias integer
);

CREATE TABLE orcamento_folha.valores (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  posto_id text NOT NULL REFERENCES orcamento_folha.funcionarios(id),
  vigencia date NOT NULL,
  salario_atual numeric,
  adicional_salarial numeric,
  ajuda_custo numeric,
  bolsa_estagio numeric,
  insalubridade numeric,
  periculosidade numeric,
  gratificacao_funcao numeric,
  plano_saude numeric,
  bolsa_estudo numeric,
  locomocao numeric,
  alimentacao numeric,
  ferias numeric,
  abono numeric,
  indenizacoes numeric,
  reajuste numeric,
  hora_atividade boolean NOT NULL
);

CREATE TABLE orcamento_folha.lotacoes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  posto_id text NOT NULL REFERENCES orcamento_folha.funcionarios(id),
  lote text NOT NULL,
  servico text NOT NULL,
  percentual numeric NOT NULL,
  vigencia date NOT NULL
);

CREATE TABLE orcamento_folha.calendario_pagamento (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  vigencia date NOT NULL,
  mes integer NOT NULL,
  ferias_coletivas boolean NOT NULL,
  decimo_pct numeric NOT NULL,
  abono_pct numeric NOT NULL
);

CREATE TABLE orcamento_folha.ferias_tiradas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  posto_id text NOT NULL REFERENCES orcamento_folha.funcionarios(id),
  inicio date NOT NULL,
  dias numeric NOT NULL,
  observacao text
);

CREATE TABLE orcamento_folha.saldo_fgts (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  posto_id text NOT NULL REFERENCES orcamento_folha.funcionarios(id),
  referencia date NOT NULL,
  valor numeric NOT NULL,
  observacao text
);

CREATE TABLE orcamento_folha.parametros (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  chave text NOT NULL,
  valor numeric NOT NULL
);

CREATE TABLE orcamento_folha.cedidos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  colaborador text,
  funcao text NOT NULL,
  carga_horaria numeric,
  cedente_id text NOT NULL,
  inicio date NOT NULL,
  fim_previsto date,
  encerramento date,
  observacao text
);

CREATE TABLE orcamento_folha.valores_cedidos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  cedido_id text NOT NULL REFERENCES orcamento_folha.cedidos(id),
  vigencia date NOT NULL,
  valor_mensal numeric NOT NULL,
  tipo_valor text NOT NULL CHECK (tipo_valor IN ('informado','equivalente')),
  observacao text
);

CREATE TABLE orcamento_folha.lotacao_cedidos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  cedido_id text NOT NULL REFERENCES orcamento_folha.cedidos(id),
  lote text NOT NULL,
  servico text NOT NULL,
  percentual numeric NOT NULL,
  vigencia date NOT NULL
);

CREATE SCHEMA IF NOT EXISTS orcamento;
GRANT USAGE ON SCHEMA orcamento TO elo_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA orcamento GRANT SELECT, INSERT, UPDATE ON TABLES TO elo_app;
CREATE TABLE orcamento.grupos_gasto (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  nome text NOT NULL,
  rh boolean NOT NULL,
  regra_rateio_id text,
  codigo_conta text
);

CREATE TABLE orcamento.fontes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  nome text NOT NULL,
  natureza text NOT NULL CHECK (natureza IN ('publica','propria')),
  uso text NOT NULL CHECK (uso IN ('livre','restrita')),
  codigo_conta text
);

CREATE TABLE orcamento.exercicios (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  ano integer NOT NULL,
  situacao text NOT NULL CHECK (situacao IN ('elaboracao','aprovado','encerrado')),
  aprovado_em date,
  aprovado_por text
);

CREATE TABLE orcamento.despesas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  ano integer NOT NULL,
  servico text NOT NULL,
  grupo_id text NOT NULL,
  fonte_id text,
  descricao text NOT NULL,
  regra_rateio_id text,
  quantidade numeric NOT NULL,
  ocorrencias numeric NOT NULL,
  valor_unitario numeric NOT NULL,
  distribuicao text NOT NULL CHECK (distribuicao IN ('igual','meses','manual')),
  m1 numeric,
  m2 numeric,
  m3 numeric,
  m4 numeric,
  m5 numeric,
  m6 numeric,
  m7 numeric,
  m8 numeric,
  m9 numeric,
  m10 numeric,
  m11 numeric,
  m12 numeric,
  categoria text NOT NULL CHECK (categoria IN ('operacional','projetos')),
  prioridade text CHECK (prioridade IN ('ui','un','ni','nn')),
  cotacao text CHECK (cotacao IN ('ok','atualizar','pendente')),
  proposto_por text,
  motivo_decisao text,
  cotado_por text,
  situacao text NOT NULL CHECK (situacao IN ('aceito','proposta','recusada')),
  observacao text,
  lancamento_rateio_id text,
  item_id text,
  area_plano_id text
);

CREATE TABLE orcamento.lancamentos_rateio (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  ano integer NOT NULL,
  grupo_id text NOT NULL,
  fonte_id text,
  descricao text NOT NULL,
  regra_rateio_id text NOT NULL,
  quantidade numeric NOT NULL,
  ocorrencias numeric NOT NULL,
  valor_unitario numeric NOT NULL,
  distribuicao text NOT NULL CHECK (distribuicao IN ('igual','meses','manual')),
  m1 numeric,
  m2 numeric,
  m3 numeric,
  m4 numeric,
  m5 numeric,
  m6 numeric,
  m7 numeric,
  m8 numeric,
  m9 numeric,
  m10 numeric,
  m11 numeric,
  m12 numeric,
  categoria text NOT NULL CHECK (categoria IN ('operacional','projetos')),
  observacao text
);

CREATE TABLE orcamento.receitas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  ano integer NOT NULL,
  fonte_id text NOT NULL,
  descricao text NOT NULL,
  valor numeric NOT NULL,
  captacao text NOT NULL CHECK (captacao IN ('garantida','negociacao','a_captar')),
  area text,
  distribuicao text NOT NULL CHECK (distribuicao IN ('igual','meses','manual')),
  m1 numeric,
  m2 numeric,
  m3 numeric,
  m4 numeric,
  m5 numeric,
  m6 numeric,
  m7 numeric,
  m8 numeric,
  m9 numeric,
  m10 numeric,
  m11 numeric,
  m12 numeric,
  observacao text,
  projeto_id text,
  projeto_codigo text
);

CREATE TABLE orcamento.fontes_folha (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  ano integer NOT NULL,
  servico text NOT NULL,
  fonte_id text
);

CREATE TABLE orcamento.centros_custo (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  servico text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('direto','indireto','despesa')),
  atendidos numeric,
  sessoes numeric,
  area_m2 numeric,
  vagas numeric,
  regra_rateio_id text,
  origem text CHECK (origem IN ('contratado','propria_apoio','propria'))
);

CREATE TABLE orcamento.ajustes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  ano integer NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('remanejamento','suplementacao')),
  origem_id text,
  destino_tipo text NOT NULL CHECK (destino_tipo IN ('despesa','receita')),
  destino_id text NOT NULL,
  mes integer NOT NULL,
  valor numeric NOT NULL,
  justificativa text NOT NULL,
  situacao text NOT NULL CHECK (situacao IN ('pendente','aprovado','recusado')),
  solicitado_por text,
  decidido_por text,
  decidido_em date,
  motivo_decisao text
);

CREATE TABLE orcamento.itens_importados (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  ano integer NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('despesa','receita')),
  item_id text NOT NULL,
  lote text NOT NULL
);

CREATE TABLE orcamento.regras_rateio (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  nome text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('area','servico')),
  base1 text NOT NULL,
  base2 text
);

CREATE TABLE orcamento.regras_rateio_participantes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  regra_id text NOT NULL REFERENCES orcamento.regras_rateio(id),
  participante text NOT NULL
);

CREATE TABLE orcamento.bases_rateio (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  nome text NOT NULL
);

CREATE TABLE orcamento.bases_rateio_valores (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  base_id text NOT NULL REFERENCES orcamento.bases_rateio(id),
  servico text NOT NULL,
  ano integer NOT NULL,
  valor numeric NOT NULL
);

CREATE TABLE orcamento.fontes_termo (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  fonte_termo_id text NOT NULL,
  fonte_id text NOT NULL,
  conta_id text
);

CREATE TABLE orcamento.categorias_plano_origens (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  fonte_termo_id text NOT NULL,
  categoria text NOT NULL,
  origem text NOT NULL
);

CREATE TABLE orcamento.cedentes (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  nome text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('poder_publico','empresa_aprendiz','empresa_pcd','outro')),
  termo_id text,
  termo_numero text,
  observacao text
);

CREATE TABLE orcamento.limites_sustentabilidade (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  indicador text NOT NULL CHECK (indicador IN ('peso_aporte','meses_reserva','concentracao_financiador','margem_operacional')),
  servico text,
  valor numeric NOT NULL
);

CREATE TABLE orcamento.areas_plano (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  nome text NOT NULL,
  codigo text
);

CREATE TABLE orcamento.itens_contabeis (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  grupo_id text NOT NULL REFERENCES orcamento.grupos_gasto(id),
  nome text NOT NULL,
  codigo text
);

CREATE TABLE orcamento.plano_contas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  exercicio integer NOT NULL,
  lote text NOT NULL,
  vigencia date NOT NULL,
  area_id text NOT NULL,
  grupo_id text NOT NULL,
  item_id text
);

CREATE SCHEMA IF NOT EXISTS orcamento_execucao;
GRANT USAGE ON SCHEMA orcamento_execucao TO elo_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA orcamento_execucao GRANT SELECT, INSERT, UPDATE ON TABLES TO elo_app;
CREATE TABLE orcamento_execucao.contas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  banco text NOT NULL,
  agencia text,
  conta text,
  tipo text NOT NULL CHECK (tipo IN ('movimento','aplicacao','caixa')),
  classe text NOT NULL CHECK (classe IN ('livre_disponivel','reserva','vinculada')),
  fonte_id text,
  unidade text
);

CREATE TABLE orcamento_execucao.saldos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  conta_id text NOT NULL REFERENCES orcamento_execucao.contas(id),
  mes text NOT NULL CHECK (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  saldo numeric NOT NULL
);

CREATE TABLE orcamento_execucao.ajustes_conciliacao (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  conta_id text NOT NULL REFERENCES orcamento_execucao.contas(id),
  mes text NOT NULL CHECK (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  valor numeric NOT NULL,
  motivo text NOT NULL
);

CREATE TABLE orcamento_execucao.mudancas_classe (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  conta_id text NOT NULL REFERENCES orcamento_execucao.contas(id),
  classe_anterior text NOT NULL CHECK (classe_anterior IN ('livre_disponivel','reserva','vinculada')),
  fonte_id_anterior text,
  a_partir_de text NOT NULL CHECK (a_partir_de ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

CREATE TABLE orcamento_execucao.historico (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  ano integer NOT NULL,
  fonte_id text NOT NULL,
  descricao text NOT NULL,
  receita numeric NOT NULL,
  linha_origem integer NOT NULL,
  observacao text,
  lote text NOT NULL
);

CREATE TABLE orcamento_execucao.historico_anos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  ano integer NOT NULL,
  despesa_total numeric NOT NULL,
  folha numeric NOT NULL,
  saldo_livre_inicial numeric,
  receita_total_planilha numeric NOT NULL,
  lote text NOT NULL
);

CREATE TABLE orcamento_execucao.realizado (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  ano integer NOT NULL,
  mes text NOT NULL CHECK (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  tipo text NOT NULL CHECK (tipo IN ('despesa','receita')),
  servico text,
  grupo_id text,
  fonte_id text NOT NULL,
  natureza text NOT NULL CHECK (natureza IN ('rh','encargos','custeio','investimento','tarifas','adiantamento_termo','receita_comum','ressarcimento')),
  valor numeric NOT NULL,
  nao_recorrente boolean NOT NULL,
  motivo_nao_recorrente text,
  observacao text,
  fonte_termo_id text,
  item_id text,
  area_plano_id text,
  projeto_id text,
  projeto_codigo text
);

CREATE TABLE orcamento_execucao.politica_reserva (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  vigencia text NOT NULL CHECK (vigencia ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  meses_minimo numeric NOT NULL,
  situacao text NOT NULL CHECK (situacao IN ('proposta','aprovada','recusada')),
  motivo text,
  livre_ok numeric NOT NULL,
  livre_atencao numeric NOT NULL,
  fim_ok numeric NOT NULL,
  exec_atencao numeric NOT NULL,
  folha_ok numeric NOT NULL,
  folha_atencao numeric NOT NULL,
  gasto_ok numeric NOT NULL,
  gasto_atencao numeric NOT NULL,
  reserva_ok numeric NOT NULL,
  reserva_atencao numeric NOT NULL
);

CREATE TABLE orcamento_execucao.usos_reserva (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  mes_pedido text NOT NULL CHECK (mes_pedido ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  valor numeric NOT NULL,
  motivo text NOT NULL,
  prazo_recomposicao text NOT NULL CHECK (prazo_recomposicao ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  situacao text NOT NULL CHECK (situacao IN ('pedido','aprovado','recusado','recomposto')),
  motivo_decisao text,
  mes_recomposicao text CHECK (mes_recomposicao ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

COMMENT ON COLUMN orcamento_folha.funcionarios.colaborador IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.funcionarios.mes_ferias IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.valores.salario_atual IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.valores.adicional_salarial IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.valores.ajuda_custo IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.valores.bolsa_estagio IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.valores.insalubridade IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.valores.periculosidade IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.valores.gratificacao_funcao IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.valores.plano_saude IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.valores.bolsa_estudo IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.valores.locomocao IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.valores.alimentacao IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.valores.ferias IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.valores.abono IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.valores.indenizacoes IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.valores.reajuste IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.ferias_tiradas.inicio IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.ferias_tiradas.dias IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.saldo_fgts.valor IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.cedidos.colaborador IS 'sigilo: pessoal';
COMMENT ON COLUMN orcamento_folha.valores_cedidos.valor_mensal IS 'sigilo: pessoal';
