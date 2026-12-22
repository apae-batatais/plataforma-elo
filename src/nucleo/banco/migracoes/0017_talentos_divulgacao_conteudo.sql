-- 0017 · Talentos, página pública mais empolgante (#438): depoimentos, números de impacto e benefícios.
-- Listas curtas em jsonb na linha única da divulgação; formato e limites são validados na aplicação.
-- Só armazenamento: nenhuma regra aqui.

ALTER TABLE talentos.divulgacao
  ADD COLUMN depoimentos jsonb,
  ADD COLUMN numeros jsonb,
  ADD COLUMN beneficios jsonb;

COMMENT ON COLUMN talentos.divulgacao.depoimentos IS 'sigilo: pessoal';
