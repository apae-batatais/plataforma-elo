-- 0008 · Talentos, entrega T3 (ADR-042): modelos de etapas, vagas, candidaturas, respostas do fit e aderência.
-- Mesmo schema "talentos". "area" e "servico" da vaga guardam o código do Núcleo, sem chave estrangeira.
-- Nenhuma regra de negócio mora aqui: só integridade (NOT NULL, UNIQUE, CHECK, chave estrangeira).
-- Não existe coluna numérica de aderência: só a faixa (decisão da Diretoria).

CREATE TABLE talentos.modelos_etapas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  nome text NOT NULL
);
CREATE UNIQUE INDEX modelos_etapas_nome_unico ON talentos.modelos_etapas (lower(nome));

CREATE TABLE talentos.etapas_do_modelo (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  modelo_id text NOT NULL REFERENCES talentos.modelos_etapas(id),
  posicao   integer NOT NULL CHECK (posicao BETWEEN 1 AND 6),
  nome      text NOT NULL
);
-- Uma etapa ativa por posição: a etapa retirada fica guardada (ativo = FALSE) e libera a posição.
CREATE UNIQUE INDEX etapas_do_modelo_posicao_unica ON talentos.etapas_do_modelo (modelo_id, posicao) WHERE ativo;

CREATE TABLE talentos.vagas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  titulo           text NOT NULL,
  cargo_id         text REFERENCES talentos.cargos(id),
  area             text,
  servico          text,
  tipo             text NOT NULL CHECK (tipo IN ('vaga', 'banco_talentos')),
  modelo_etapas_id text REFERENCES talentos.modelos_etapas(id),
  situacao         text NOT NULL CHECK (situacao IN ('aberta', 'encerrada')),
  descricao        text,
  publicada_em     timestamptz NOT NULL,
  encerrada_em     timestamptz,
  CHECK ((tipo = 'banco_talentos' AND modelo_etapas_id IS NULL) OR (tipo = 'vaga' AND modelo_etapas_id IS NOT NULL))
);

CREATE TABLE talentos.candidaturas (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  candidato_id text NOT NULL REFERENCES talentos.candidatos(id),
  vaga_id      text NOT NULL REFERENCES talentos.vagas(id),
  etapa_ordem  integer NOT NULL CHECK (etapa_ordem BETWEEN 0 AND 6),
  etapa_nome   text NOT NULL,
  situacao     text NOT NULL CHECK (situacao IN ('em_andamento', 'aprovado', 'reprovado', 'desistiu')),
  UNIQUE (candidato_id, vaga_id)
);
COMMENT ON COLUMN talentos.candidaturas.etapa_nome IS 'sigilo: pessoal';
COMMENT ON COLUMN talentos.candidaturas.situacao IS 'sigilo: pessoal';

CREATE TABLE talentos.historico_etapa_candidatura (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  candidatura_id text NOT NULL REFERENCES talentos.candidaturas(id),
  etapa_ordem    integer NOT NULL CHECK (etapa_ordem BETWEEN 0 AND 6),
  etapa_nome     text NOT NULL,
  entrou_em      timestamptz NOT NULL,
  saiu_em        timestamptz,
  movido_por     text NOT NULL,
  motivo         text
);
COMMENT ON COLUMN talentos.historico_etapa_candidatura.motivo IS 'sigilo: pessoal';

CREATE TABLE talentos.respostas_fit (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  candidatura_id text NOT NULL REFERENCES talentos.candidaturas(id),
  pergunta_id    text NOT NULL REFERENCES talentos.perguntas_fit(id),
  resposta       integer NOT NULL CHECK (resposta BETWEEN 1 AND 5),
  respondido_em  timestamptz NOT NULL,
  UNIQUE (candidatura_id, pergunta_id)
);
COMMENT ON COLUMN talentos.respostas_fit.resposta IS 'sigilo: pessoal';

CREATE TABLE talentos.candidaturas_aderencia (
  id text PRIMARY KEY, versao integer NOT NULL DEFAULT 1, ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  ordem bigint GENERATED ALWAYS AS IDENTITY,
  candidatura_id    text NOT NULL REFERENCES talentos.candidaturas(id),
  caracteristica_id text NOT NULL REFERENCES talentos.caracteristicas(id),
  faixa             text NOT NULL CHECK (faixa IN ('alta', 'media', 'baixa')),
  calculada_em      timestamptz NOT NULL,
  UNIQUE (candidatura_id, caracteristica_id)
);
COMMENT ON COLUMN talentos.candidaturas_aderencia.faixa IS 'sigilo: pessoal';
