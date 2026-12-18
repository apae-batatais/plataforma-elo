# Folha prevista no Painel de execução e no Resultado por plano (#403) — andamento

Especificação: `src/modulos/orcamento/especificacao.md` (seção "Folha prevista no Painel de execução…"). Entrega única.

- [x] Aba `FolhaNoPlano` + migração `0014` + `previstoDaFolha`/`resumoFolhaParaPainel` (folha.ts), usados também pela Previsão
- [x] `aplicacao/folha-no-plano.ts` (ler, gravar, herança, auditoria, conflito) e `carregar` somando a folha ao previsto
- [x] Testes (`testes/folha-no-plano.test.ts`)
- [x] Tela Cadastros › Folha no plano de contas, avisos nos dois painéis, dica nas linhas, Ajuda, CLAUDE.md do módulo
- [x] `npm run verificar` e `npm run build` verdes; PR aberto
