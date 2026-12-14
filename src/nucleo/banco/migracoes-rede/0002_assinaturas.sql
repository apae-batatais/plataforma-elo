-- 0002 · Assinatura e pagamento das instituições (ADR-048, proposta #357, entrega 1).
-- Só guarda: a situação do pagamento é calculada na aplicação e nenhuma regra mora aqui.
-- Instituição sem linha em rede.assinaturas é isenta. Nada é apagado; pagamento errado se corrige com estorno.

CREATE TABLE rede.assinaturas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  instituicao                       text NOT NULL,
  plano                             text NOT NULL CHECK (plano IN ('basico','intermediario','avancado')),
  ciclo                             text NOT NULL CHECK (ciclo IN ('mensal','anual')),
  complementos                      text,
  vencimento                        date,
  contato_cobranca                  text NOT NULL,
  suspensa_por_falta_de_pagamento   boolean NOT NULL DEFAULT false,
  aviso_vencimento_em               date,
  aviso_suspensao_em                date,
  observacao                        text
);
CREATE UNIQUE INDEX assinaturas_instituicao_ativa ON rede.assinaturas (instituicao) WHERE ativo;
COMMENT ON COLUMN rede.assinaturas.contato_cobranca IS 'Sigilo: pessoal.';

CREATE TABLE rede.pagamentos (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  instituicao          text NOT NULL,
  tipo                 text NOT NULL CHECK (tipo IN ('pagamento','estorno')),
  recebido_em          date NOT NULL,
  ciclo                text NOT NULL,
  plano                text NOT NULL,
  valor_centavos       integer,
  vencimento_anterior  date,
  novo_vencimento      date,
  registrado_por       text NOT NULL
);
CREATE INDEX pagamentos_instituicao ON rede.pagamentos (instituicao);
COMMENT ON COLUMN rede.pagamentos.registrado_por IS 'Sigilo: pessoal.';
