# Plano · Cadastro de pessoas em lote (#350)

Especificação: `docs/especificacao-pessoas-em-lote.md` · ADR-047. Ramo: `feat/nucleo-pessoas-em-lote`
(parte do ramo da #349, ainda sem PR; ver decisões no PR).

1. Motor genérico de planilha no Núcleo (`src/nucleo/importacao/planilha.ts`) + testes.
2. Duplicidade extraída de `cadastrarPessoa` (`gravacao.ts`) e casos de uso `src/nucleo/pessoas/importacao.ts` + testes.
3. Página `/nucleo/pessoas/importar` (três passos), botão em Pessoas.
4. Ajuda, roadmap, verificação e PR.
