-- Contrapartida por categoria do plano de aplicação de cada fonte de termo (#407). Só armazenamento;
-- a soma e as regras ficam na aplicação. Nada é reescrito: o valor antigo de termo_fontes.recursos_proprios fica onde está.
ALTER TABLE parcerias.termo_fonte_categorias ADD COLUMN contrapartida numeric NOT NULL DEFAULT 0;
