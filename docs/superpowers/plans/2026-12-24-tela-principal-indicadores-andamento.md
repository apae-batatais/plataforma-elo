# Tela principal com indicadores · andamento (proposta #446)

Especificação: `docs/especificacao-tela-principal.md` (PR #447) · ADR-055.

## Entrega 1 de 2: casos de uso de leitura e junção da agenda

- [x] Requisições: `tempoDeAtendimento` (média envio→conclusão dos últimos 3 meses, referência = prazo de aprovação + atendimento), exportado no `index.ts`; teste de quem vê.
- [x] Projetos: `atividadesDaPessoa`; Comunicação: `publicacoesDaPessoa`; ambos no `index.ts`, com teste de "só o que é da pessoa".
- [x] Plataforma: `agendaDaPessoa` em `FonteAgendaBusca` e `src/plataforma/agenda-da-semana.ts` (janela de 7 dias, atrasadas, corte em 8).
- [x] Orçamento: exportar `lerPainelExecucao` no `index.ts` (entrega 2, junto da tela).

## Entrega 2 de 2: nova tela principal e ajuda

- [x] Extrair as pendências de `page.tsx` para `src/plataforma/` e os blocos para `src/app/(elo)/_inicio/`.
- [x] Cartões de indicador (tempo e execução), agenda e pendências lado a lado, "Seus apps" e "Administração" separados, rodapé "Em construção".
- [x] Ajuda (assunto "Tela inicial"); revisão de usabilidade feita pelo código (sem navegador nesta rodada); nenhum `CLAUDE.md` de módulo muda.
