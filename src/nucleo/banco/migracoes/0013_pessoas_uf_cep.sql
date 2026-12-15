-- UF e CEP no endereço da pessoa (issue #349). Só armazenamento; a regra da sigla fica na aplicação.
ALTER TABLE nucleo.pessoas ADD COLUMN uf text, ADD COLUMN cep text;
COMMENT ON COLUMN nucleo.pessoas.uf IS 'sigilo: pessoal';
COMMENT ON COLUMN nucleo.pessoas.cep IS 'sigilo: pessoal';
