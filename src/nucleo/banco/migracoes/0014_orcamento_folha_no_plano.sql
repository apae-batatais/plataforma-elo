-- Onde a folha prevista aparece nos painéis de execução (#403). Só armazenamento; a regra fica na aplicação.
CREATE TABLE orcamento.folha_no_plano (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  ano integer NOT NULL,
  grupo_id text,
  item_id text
);
