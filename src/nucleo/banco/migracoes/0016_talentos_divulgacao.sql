-- 0015 · Talentos, divulgação pública (#380, ADR-051): texto e imagens do carrossel.
-- Mesmo schema "talentos". Nenhuma coluna é dado pessoal. Só integridade aqui; regra na aplicação.

CREATE TABLE talentos.divulgacao (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  titulo            text,
  missao            text,
  processo_seletivo text
);
-- No máximo uma linha ativa.
CREATE UNIQUE INDEX divulgacao_uma_ativa ON talentos.divulgacao ((true)) WHERE ativo;

CREATE TABLE talentos.divulgacao_imagens (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  arquivo_id        text NOT NULL,
  nome_original     text,
  tipo              text NOT NULL CHECK (tipo IN ('jpeg', 'png', 'webp')),
  tamanho           integer NOT NULL CHECK (tamanho > 0),
  texto_alternativo text NOT NULL,
  posicao           integer NOT NULL CHECK (posicao BETWEEN 0 AND 6),
  enviado_em        timestamptz NOT NULL
);
-- Posição 0 só existe no meio de uma troca de ordem. Uma imagem ativa por posição: a retirada fica guardada (ativo = FALSE) e libera a posição.
CREATE UNIQUE INDEX divulgacao_imagens_posicao_unica ON talentos.divulgacao_imagens (posicao) WHERE ativo;
