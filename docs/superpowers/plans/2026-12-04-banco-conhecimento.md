# Plano · Banco, entrega 4: Conhecimento (#303)

Desenho: seção "Banco de dados" em `src/modulos/conhecimento/especificacao.md` (exceção da Diretoria estendida aos módulos).

1. Migração `0003_conhecimento.sql` (8 tabelas, schema `conhecimento`).
2. `ArmazenamentoNucleoBanco` aceita tabelas de módulos (tipos, posição de inclusão quando `ordem` já existe); `ArmazenamentoHibrido` recebe a lista de planilhas no banco.
3. Plataforma: `MODULOS_NO_BANCO`, `TABELAS_NO_BANCO` (demonstração, produção com banco e testes).
4. Testes: `testes/banco.test.ts` e os testes do módulo rodando sobre o banco (PGlite).
5. Docs: especificação e CLAUDE.md do módulo.
