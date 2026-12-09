# Plano · Limpeza interna do armazenamento (proposta #343, especificação no PR #344)

Segue a especificação aprovada (PR #344, `docs/especificacao-banco-de-dados.md`, seção "Entrega
12"): retirar `ArmazenamentoMemoria`, `ArmazenamentoHibrido`, `garantirAbas` e `tabela.ts` do
contrato, com testes só em PGlite, e trocar os nomes da época das planilhas. Nada muda para quem
usa. Em 5 partes, cada uma com `npm run verificar` e `npm run build` verdes antes do commit.

Retoma a parte 1 do plano anterior (`2026-12-08-banco-entrega-12.md`, superado): ela já está feita
(PR #340). Este plano cobre o que falta.

1. Testes do Núcleo: trocar `ArmazenamentoMemoria`/`ArmazenamentoHibrido` por PGlite nos testes de
   `src/nucleo/`.
2. Testes da plataforma: idem em `src/plataforma/`.
3. Testes dos módulos: idem em `src/modulos/*` (um módulo por vez, se a suíte ficar grande).
4. Retirada: apagar `ArmazenamentoMemoria`, `ArmazenamentoHibrido`, `garantirAbas` e `tabela.ts` do
   contrato de armazenamento, já que nada mais os usa.
5. Nomes da época das planilhas (`planilha`→`esquema`, `aba`→`tabela`, `Planilhas`→`Dados`, pasta
   `src/nucleo/dados/`): **entra**, só depois das partes 1 a 4, conforme a seção "Nomes (parte 5)" de
   `docs/especificacao-banco-de-dados.md` (lista os nomes no PR antes de trocar; um PR por pasta grande).
