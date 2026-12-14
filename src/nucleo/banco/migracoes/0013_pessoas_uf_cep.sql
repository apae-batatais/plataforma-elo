-- 0013 · UF e CEP no endereço da pessoa (issue #349). Colunas opcionais; registros antigos ficam nulos.
ALTER TABLE nucleo.pessoas ADD COLUMN uf text, ADD COLUMN cep text;
COMMENT ON COLUMN nucleo.pessoas.uf IS 'sigilo: pessoal';
COMMENT ON COLUMN nucleo.pessoas.cep IS 'sigilo: pessoal';
