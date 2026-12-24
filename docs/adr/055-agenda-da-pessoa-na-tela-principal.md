# ADR-055 · Agenda da pessoa na tela principal

- Situação: proposta (especificação da #446)
- Data: 2026-12-24
- Estende: ADR-024 (agenda e busca pela composição)

## Contexto

A tela principal vai mostrar a "agenda da semana" só com o que é da pessoa: atividades de projeto em que ela é responsável e
publicações agendadas dos pedidos que ela fez (decisão da Diretoria na #446). A agenda única (ADR-024) devolve tudo o que a
pessoa pode ver, e não distingue "é meu". Filtrar depois, na plataforma, exigiria que ela conhecesse os campos de cada módulo
(`responsavel`, `solicitante`), o que quebra a fronteira entre módulos.

## Decisão

1. `FonteAgendaBusca` (`src/plataforma/fontes-agenda-busca.ts`) ganha o campo opcional `agendaDaPessoa`, com a mesma assinatura
   de `agenda` e o mesmo tipo `ItemDaAgenda`. Cada módulo decide o que é "da pessoa" com as regras que já tem; a plataforma só
   junta, ordena e corta a janela (`agenda-da-semana.ts`).
2. Projetos e Comunicação exportam a função no `index.ts`. A agenda completa (`/agenda`) não muda.
3. O tempo de atendimento das requisições (envio até conclusão) é um caso de uso novo de leitura em Requisições, exportado no
   `index.ts`. A execução orçamentária usa `lerPainelExecucao` já existente.
4. Nada é gravado nem auditado de novo: são leituras agregadas; leitura individual de dado sensível não ocorre (só títulos
   de atividade e de pedido, que a pessoa já vê no app de origem).

## Consequências

- Um módulo novo que queira aparecer na agenda da pessoa implementa a mesma função e entra na lista de fontes.
- A plataforma continua sem ler tabelas de módulo; o teste de fronteiras (`npm run fronteiras`) segue valendo.
- Se a Diretoria mudar a decisão (ex.: Comunicação ver todas as publicações), muda a regra dentro do módulo, sem tocar na
  composição.
