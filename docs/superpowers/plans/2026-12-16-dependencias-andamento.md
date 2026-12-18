# Atualização de dependências (#374): andamento

Especificação: `docs/especificacao-atualizacao-de-dependencias.md`.

- [x] Entrega 1 de 3: Next.js 15.5.29 e PostCSS (alertas #1, #3, #4, #5, #7, #8, #9)
- [ ] Entrega 2 de 3: versões internas do exceljs (#2, #14, #16)
- [ ] Entrega 3 de 3: ferramentas de desenvolvimento (#6, #10, #11, #12, #13)

## Entrega 1: o que mudou

- `next` e `eslint-config-next` em 15.5.29 (fecham #7, #8, #9).
- Correção da especificação: o Next 15.5.29 **ainda embute o PostCSS 8.4.31** (vulnerável). Por isso
  entrou um `overrides` (`next` → `postcss ^8.5.35`) e o `npm update postcss` sobe a outra cópia
  (8.5.35). `npm audit` não aponta mais `next` nem `postcss`.
