# Plano · Banco, entrega 9: Orçamento (#303)

Desenho: seção "Banco de dados" em `src/modulos/orcamento/especificacao.md` (exceção da Diretoria estendida aos módulos).

1. Migração `0011_orcamento.sql` (40 tabelas em 3 schemas), gerada das declarações `definirTabela`.
2. Tipos das colunas no armazenamento do banco.
3. Plataforma: `orcamento`, `orcamento_execucao`, `orcamento_folha` em `MODULOS_NO_BANCO` e `TABELAS_NO_BANCO`.
4. Testes: `testes/banco.test.ts`; os testes do módulo rodam sobre o banco (PGlite) via `testes/apoio-banco.ts`.
5. Docs: especificação e CLAUDE.md do módulo.
