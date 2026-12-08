# ADR-045 · Testes só com PGlite e retirada do armazenamento em memória e dos nomes de planilha

- Situação: aceita (aplicação em partes, sem prazo)
- Data: 08/12/2026 · Proposta: #343 (origem: entrega 12 da #303)
- Especificação: `docs/especificacao-banco-de-dados.md`, seção "Entrega 12 · Limpeza interna"

## Contexto

A ADR-042 levou todos os dados do Elo para o Postgres. O código ainda guarda restos da época das
planilhas: `ArmazenamentoMemoria`, `ArmazenamentoHibrido`, `garantirAbas` e os nomes `planilha` e `aba`.
Cerca de 25 arquivos de teste dependem da memória. Há duas formas de guardar dados no código, e um teste
que passa na memória pode não passar no banco real (a memória não aplica as migrações, os tipos nem a
conferência de versão do Postgres).

## Decisão

1. Todo teste que precisa de armazenamento usa PGlite com as migrações reais (o mesmo Postgres da produção).
2. `ArmazenamentoMemoria`, `ArmazenamentoHibrido`, `garantirAbas`, `listarAbas` e `ErroEstruturaAusente`
   saem do código; `prepararEstrutura` fica só com a configuração inicial.
3. `tabela.ts` sai de `src/nucleo/armazenamento/` para `src/nucleo/dados/`; `planilha`/`aba` viram
   `esquema`/`tabela` e `Planilhas` vira `Dados`, por renomeação mecânica, na última parte.
4. Mudar o contrato de "aba e número de linha" para "tabela e id" **não** faz parte desta decisão.
5. Feito em partes pequenas (testes do Núcleo, da plataforma, dos módulos; retirada; nomes), cada uma com
   `verificar` e `build` verdes e sem mudança visível.

## Consequências

- Uma só forma de guardar dados; testes mais fiéis à produção.
- Suíte de testes possivelmente mais lenta (PGlite por arquivo); regra de mitigação na especificação.
- Várias centenas de arquivos mudam de import na parte 5, o que gera conflito com outros PRs abertos:
  por isso a parte 5 vai por último e por pasta.
- A ADR-011 já foi substituída no armazenamento pela ADR-042; esta ADR completa a limpeza.
