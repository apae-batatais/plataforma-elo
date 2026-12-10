# ADR-046 · Leitura de planilha e DE-PARA de colunas disponíveis ao Núcleo

- Situação: proposta (vale ao aprovar a especificação)
- Data: 10/12/2026 · Proposta: #350
- Especificação: `docs/especificacao-pessoas-em-lote.md`

## Contexto

A importação da folha do Orçamento tem um motor de leitura de .xlsx e de sugestão de colunas por título
(`src/modulos/orcamento/dominio/importacao.ts` e `aplicacao/importacao.ts`). A importação de pessoas em
lote (#350) é do Núcleo e precisa do mesmo mecanismo. Núcleo não pode importar de módulo (regra 3 e
`npm run fronteiras`), e mexer no Orçamento não faz parte da proposta (regra 2).

## Decisão

1. Cria-se `src/nucleo/importacao/` com as peças **genéricas**: leitura de .xlsx em abas de células
   (resultado de fórmula, texto formatado, erro de fórmula vazio), normalização de títulos, escolha da aba,
   achar a linha do cabeçalho e sugerir uma coluna por campo a partir de uma lista de títulos conhecidos.
2. O Orçamento **não é alterado** nesta proposta. O código dele continua como está.
3. Quem precisar do mesmo mecanismo no futuro (outros módulos) usa o do Núcleo.

## Consequências

- Há duas implementações parecidas por um tempo (Orçamento e Núcleo). Unificar é uma entrega à parte, só
  com pedido da Diretoria, e fica no roadmap.
- O Núcleo ganha uma dependência carregada sob demanda (`exceljs`, já usada) e fica sem importar módulo.
- A regra "a análise não grava; a gravação reconfere tudo" vale para qualquer importação futura.
