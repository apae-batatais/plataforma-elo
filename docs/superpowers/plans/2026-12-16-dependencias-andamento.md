# Atualização de dependências (#374): andamento

Especificação: `docs/especificacao-atualizacao-de-dependencias.md`.

- [x] Entrega 1 de 3: Next.js 15.5.29 e PostCSS (alertas #1, #3, #4, #5, #7, #8, #9)
- [x] Entrega 2 de 3: versões internas do exceljs (#2, #14, #16)
- [x] Entrega 3 de 3: ferramentas de desenvolvimento (#6, #10, #11, #12, #13)

## Entrega 1: o que mudou

- `next` e `eslint-config-next` em 15.5.29 (fecham #7, #8, #9).
- Correção da especificação: o Next 15.5.29 **ainda embute o PostCSS 8.4.31** (vulnerável). Por isso
  entrou um `overrides` (`next` → `postcss ^8.5.35`) e o `npm update postcss` sobe a outra cópia
  (8.5.35). `npm audit` não aponta mais `next` nem `postcss`.

## Entrega 2: o que mudou

- Concluída: `overrides` do `exceljs` para `unzipper ^0.12.5` (#16), `uuid ^11.1.1` (#2) e, no
  `archiver-utils`, `glob ^15.0.8` (#14). `npm audit` não aponta mais `unzipper`, `uuid` nem `glob`.
- Os testes de importação (`importacao`, `importacao-itens`, `codigo-conta`, `pessoas-importacao`)
  passam sem alteração; ler e gravar planilha com o `exceljs` e carregar o `archiver` seguem iguais.
- Achado para a entrega 3: o `npm audit` agora também mostra **`vite` crítico** (execução remota no
  servidor de desenvolvimento, 8.3.0 a 8.3.6; é o alerta novo) e `cross-spawn` ainda crítico em
  7.0.0 a 7.1.0, além de `semver` e `@typescript-eslint` (moderados). Todos são só desenvolvimento.

## Entrega 3: o que mudou

- `npm audit fix` só no `package-lock.json` (nenhum arquivo de `src/` nem o `package.json` mudam): `cross-spawn` (#10, #12, #13), `minimatch` (#6, #11), `vite` (crítico novo, via vitest), `semver` e `@typescript-eslint`. `npm audit` termina com 0 vulnerabilidades.
