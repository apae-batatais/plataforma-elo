# Andamento: divulgação pública do Talentos (#380)

Especificação: `src/modulos/talentos/especificacao.md` (seção "Divulgação pública do Talentos"), ADR-051.

## Entrega 1 de 2 — Cadastro da divulgação (ramo `feat/talentos-divulgacao-cadastro`)

- [x] Migração 0015, tabelas `Divulgacao` e `DivulgacaoImagens`, tipos de coluna no armazenamento do banco
- [x] Permissão `talentos.divulgacao.gerenciar` nos dados iniciais (RH/DP e Diretoria)
- [x] Casos de uso `aplicacao/divulgacao.ts` e testes (`testes/divulgacao.test.ts`, 16 casos)
- [x] Rota pública `/talentos/imagem/<id>`
- [x] Tela `/admin/divulgacao`, item de menu com ícone próprio, "Compartilhar", Ajuda da edição
- [ ] `npm run verificar` e `npm run build` no fim

## Entrega 2 de 2 — Página pública (ramo `feat/talentos-divulgacao-publica`)

- [x] `/talentos` vira a divulgação, `Carrossel`, prévia de vagas, regras 1 a 6, Ajuda do candidato, testes
- [ ] `npm run verificar` e `npm run build` no fim
