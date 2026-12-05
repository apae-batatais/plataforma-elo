# Plano · Banco, entrega 10: Avaliação, Educação e Saúde (#303)

Desenho: seção "Banco de dados" na `especificacao.md` de cada módulo (exceção da Diretoria estendida aos módulos).

1. Migração `0012_avaliacao_educacao_saude.sql` (11 tabelas em 3 schemas, sigilo em COMMENT, sem DELETE).
2. Tipos das colunas: chave com o schema (`schema.tabela.coluna`), porque as três planilhas repetem `Instrumentos`, `Aplicacoes` e `Respostas`.
3. Plataforma: três planilhas em `MODULOS_NO_BANCO` e `TABELAS_NO_BANCO`.
4. Testes: `testes/banco.test.ts` e `testes/apoio-banco.ts` em cada módulo; os testes existentes rodam sobre o banco.
5. Docs: especificação e CLAUDE.md de cada módulo.
