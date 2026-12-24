# Tela principal com indicadores gerenciais · especificação

Proposta #446 · 24/12/2026 · ADR-055 · app: plataforma (composição, `src/app/(elo)/page.tsx`)

## Decisões da Diretoria (comentário da issue)

1. **Execução orçamentária (opção 1):** só quem já tem `orcamento.execucao.ver`. Diretoria e Financeiro veem o percentual geral
   (receita e despesa). A Coordenação vê só a despesa dos seus Serviços, com o rótulo "Despesa dos seus serviços". Os demais não
   veem o cartão.
2. **Agenda da semana (opção 3):** só o que é da pessoa: atividades de projeto em que ela é a responsável e publicações
   agendadas dos pedidos que ela fez.
3. **Leiaute (opção 1):** leiaute novo a partir das duas explorações do Figma: indicadores em cartões no alto, agenda e
   pendências lado a lado e, abaixo, "Seus apps" separado de "Administração da plataforma".
4. (Da proposta) Tempo = envio até a conclusão (atendimento completo). Agenda junta atividades de projeto e publicações
   agendadas; reservas de espaço ficam de fora.

## Objetivo e para quem

Quem entra no Elo vê, sem rolar, o que ajuda a decidir ou agir: o que espera por ela, o que vence nesta semana, e (conforme o
perfil) como estão o atendimento das requisições e a execução do orçamento. As contagens de "apps disponíveis" e "em construção"
deixam de ser destaque.

## Usuários e permissões

Nenhuma permissão nova. Cada cartão aparece só para quem já pode ver aquilo no app de origem; sem permissão, o cartão **não
aparece** (não há "sem acesso" na tela principal).

| Bloco | Quem vê | Regra de dados |
| --- | --- | --- |
| Pendências | Todos (já é assim hoje) | As mesmas pendências de hoje, só resumidas |
| Tempo até o atendimento | Quem tem `requisicoes.painel` | Só as requisições que a pessoa já vê no Painel de prazos (`podeVer`) |
| Execução orçamentária | Quem tem `orcamento.execucao.ver` (com ou sem escopo) | Nível `completo`: despesa e receita. Nível `escopo` (Coordenação): só despesa dos Serviços do escopo, rótulo "Despesa dos seus serviços", sem receita nem adiantamentos. Quem só tem `orcamento.painel.ver` não vê o cartão |
| Agenda da semana | Todos (pode vir vazia) | Só o que é da pessoa: ver "Agenda da semana" |
| Seus apps / Administração | Como hoje (menu por perfil e permissões `core.*.ler`) | — |

App fora do plano ou não liberado (ADR-048) não entra em nenhum bloco, como hoje nas pendências.

## Entidades

Nenhuma tabela nova nem coluna nova; nada é gravado. Leitura só, pelos casos de uso dos módulos (a composição da plataforma
já os importa em `page.tsx`; módulo nunca importa outro módulo).

## Regras de negócio (com teste)

**Pendências (resumo)**

1. Uma linha por app (e uma para "Plataforma"), na ordem do menu (`agruparPendencias`, já existente). Cada linha mostra ícone e
   nome do app, a contagem ("3 pendências") e o texto da primeira pendência do grupo; "Ver tudo" leva ao app (à tela da
   pendência quando há uma só). A lista detalhada atual sai da tela principal; os textos e links das pendências não mudam.
2. Pendência vencida continua marcada com ícone e texto (não só cor).

**Tempo até o atendimento completo**

3. Conta a requisição **concluída** (`concluida_em` preenchido, situação atendida ou atendida em parte) no período, das que a
   pessoa pode ver. Período: **últimos 3 meses** (mês atual e 2 anteriores), mês pelo horário de Brasília.
4. Tempo de cada requisição = horas úteis de `enviada_em` a `concluida_em` (`horasUteis`, com expediente e feriados já
   cadastrados). Valor do cartão = **média** das requisições do período.
5. Referência = média do prazo combinado das mesmas requisições, isto é, `prazo_aprovacao + prazo_atendimento` do Tipo de cada
   uma (horas úteis). O cartão diz "Dentro do prazo combinado" ou "Acima do prazo combinado" (texto e ícone) e o percentual de
   requisições concluídas dentro do prazo combinado somado.
6. Reserva de espaço e pedido de veículo não entram (não têm etapa de atendimento; regra 9 de Requisições).
7. Sem nenhuma concluída no período: valor `null`, mostra "—" e a frase "Nenhuma requisição concluída nos últimos 3 meses".
8. Quem tem `requisicoes.painel` com escopo vê só o que seu escopo alcança; testes: Diretoria vê todas, Coordenação só as do
   escopo, quem não tem a permissão não recebe o dado.

**Execução orçamentária**

9. Usa `lerPainelExecucao` do ano corrente, o mesmo cálculo do Painel de execução (período já considera os meses informados). O
   percentual de cada medida é o `execucao` dela; `null` (sem Previsão aprovada ou sem previsto) mostra "—", nunca 0%.
10. Nível `completo`: duas medidas, **Despesa** e **Receita**. Nível `escopo`: só **Despesa**, com o rótulo "Despesa dos seus
    serviços"; a receita não é lida nem enviada à tela. Quem não tem `execucao.ver` não chama o caso de uso.
11. Percentual acima de 100% é mostrado com o valor real escrito ("112%"); a barra enche até o fim.
12. O cartão leva ao Painel de execução ("Ver o painel de execução").

**Agenda da semana**

13. Janela: **hoje e os 6 dias seguintes** (7 dias, horário de Brasília), mais as **atrasadas** (data anterior a hoje, ainda
    em aberto) no topo, marcadas com ícone e texto "Atrasada".
14. Atividade de projeto entra se: a pessoa é a `responsavel` (e-mail) da atividade; a situação é `a_fazer` ou `em_andamento`;
    o projeto não está encerrado e a pessoa ainda pode ver o projeto (`podeVerProjeto`). A data é `fim_previsto`; título
    "Atividade: <descrição> (<projeto>)"; leva a `/projetos/[id]`. Atividade concluída ou cancelada não entra.
15. Publicação agendada entra se o pedido é da pessoa (`solicitante` = e-mail dela) e a situação é `agendado`; data
    `agendado_para` em Brasília; leva a `/comunicacao/[id]`. A Comunicação e quem tem "ver todos" **não** veem as dos outros
    aqui (decisão 2); elas continuam na Agenda completa e em "Publicar hoje" nas pendências.
16. Ordem: data, depois hora quando houver, depois título. Mostra até 8 itens e "Ver agenda completa" (`/agenda`).
17. A agenda completa (`/agenda`, ADR-024) **não muda**: ela continua mostrando tudo o que a pessoa vê.

## Telas

### Tela principal (`/`)

1. **Quem usa e o que quer:** qualquer pessoa que entra; quer saber o que fazer agora. Caminho mais curto: uma pendência é
   resolvida em 2 cliques ("Ver tudo" no app → ação); um item da agenda, em 1 clique.
2. **Primeira dobra (computador):** saudação e data; faixa de indicadores (até 2 cartões); logo abaixo, Agenda e Pendências lado
   a lado. A ação principal é "Ver tudo" na primeira pendência. Quem não vê nenhum indicador começa direto em Agenda e
   Pendências. No celular tudo empilha: indicadores, pendências, agenda (o que pede ação vem antes da agenda).
3. **Ordem do leiaute:** (a) saudação; (b) "Indicadores" (cartões); (c) "Agenda da semana" e "Pendências" lado a lado;
   (d) "Seus apps"; (e) "Administração da plataforma" (Acessos, Áreas, Serviços), seção própria com título e com um filete
   de separação; (f) rodapé discreto.
4. **Componentes de `src/ui/`:** `CabecalhoPagina`, `Secao`, `Etiqueta`, `EstadoVazio`, `NumeroQueConta` (tempo médio),
   `Indicadores` (execução, valor de 0 a 100 com `referencia`), `cartao-brilho` e `anel-pulsante` (cartões de app, como hoje),
   `ICONES`. Nenhuma peça nova em `src/ui/`; nada muda no Núcleo de interface. Cada cartão de indicador é clicável como um
   todo (`cartao-brilho`).
5. **Gráficos:**
   - *Tempo até o atendimento.* Pergunta: "as requisições estão sendo atendidas no prazo?". Forma: número grande (tabela da
     habilidade `graficos`: valor único), `NumeroQueConta`, formato `numero` com "h úteis". Título em conclusão, por exemplo
     "Requisições levam 18 h úteis para serem atendidas, dentro do prazo combinado" (ou "…acima do prazo combinado"). Leitura
     ao lado: "Prazo combinado: 24 h úteis" e "86% concluídas dentro do prazo"; link "Ver o painel de prazos". Sem dados:
     regra 7.
   - *Execução orçamentária.* Pergunta: "quanto do previsto já foi executado?". Forma: `Indicadores` (percentual contra a
     Previsão), uma barra por medida (Despesa e, no nível completo, Receita), cor do app Orçamento, sem referência
     tracejada (não há meta), `descricao` preenchida. Título em conclusão: "Despesa executou 54% do previsto até <mês>".
     Sem Previsão aprovada: "—" e "Sem Previsão aprovada para comparar." com link ao app.
   - Nenhum gráfico tem mais de uma série; sem pizza.
6. **Estados:**
   - Sem pendência: "Nada pendente por aqui." (como hoje).
   - Agenda vazia: `EstadoVazio` "Nada seu vence nesta semana." e a ação "Ver agenda completa".
   - Falha ao ler um bloco (planilha ou módulo não preparado): o bloco mostra `Aviso` "Não foi possível ler <bloco> agora.
     Tente de novo mais tarde." e os outros blocos continuam (como já é com as pendências, hoje em silêncio: passa a avisar).
   - Sem permissão: o cartão não aparece (ver "Usuários e permissões").
   - Não há formulário nem ação que grava; portanto não há "gravando" nem "gravou".
7. **Ação sem volta:** nenhuma.
8. **Celular e teclado:** uma coluna; cartões de indicador empilhados; itens com área de clique de 44 px. Ordem do Tab = ordem
   visual: indicadores, agenda, pendências, apps, administração. Foco visível; "menos movimento" desliga a subida dos
   números e o anel.
9. **Rodapé "Em construção":** uma linha discreta ("Em construção: N apps") com `<details>` que abre a lista atual (nome,
   fase e descrição). Fechada por padrão. Sem número em destaque.
10. **Melhorias de experiência (sugestão, a Diretoria decide):** (a) mostrar na agenda um botão "Marcar atividade como
    concluída" direto da tela principal (hoje só no app); (b) atalho "Ver tudo" das pendências abrir já filtrado no app;
    (c) a Comunicação ver na agenda as publicações de todos, já que ela as publica (hoje vê só em "Publicar hoje").
    Nenhuma entra nesta entrega.

## Fica de fora (vai para o `docs/roadmap.md`)

- Reservas de espaço e de veículo na agenda da semana (decisão da proposta).
- Escolher o período do tempo de atendimento e da execução na tela principal (fixos: 3 meses e ano corrente).
- Mostrar o tempo separado por Tipo ou por setor (existe no Painel de prazos).
- Agenda da equipe/da área para coordenação e Comunicação.

## Frentes

- `regras e dados`: (1) Requisições: caso de uso novo de leitura `tempoDeAtendimento` (média envio→conclusão e referência),
  exportado no `index.ts`; (2) Projetos: `atividadesDaPessoa` (atividades da pessoa na janela); (3) Comunicação:
  `publicacoesDaPessoa`; (4) plataforma: `FonteAgendaBusca` ganha `agendaDaPessoa?` (ADR-055) e novo
  `src/plataforma/agenda-da-semana.ts` que junta, ordena e corta; (5) Orçamento: sem código novo (usa `lerPainelExecucao`
  pelo `index.ts`; se não estiver exportado, exportar). Testes de quem vê e quem não vê em cada um.
- `telas`: reescrever `src/app/(elo)/page.tsx` (hoje com 467 linhas: extrair os blocos para `src/app/(elo)/_inicio/`
  e as pendências para uma função em `src/plataforma/`), ajuda atualizada (`src/app/(elo)/ajuda/`), `CLAUDE.md` do que mudar.
- `infraestrutura`: nenhuma.

Alterações em módulos (Requisições, Projetos, Comunicação) são só de leitura e foram pedidas pela proposta; o Núcleo de
interface não muda.

## Entregas

Uma entrega só é grande; sugestão de duas, se o PR passar de ~25 arquivos: (1) casos de uso de leitura + testes +
`agenda-da-semana`; (2) nova tela principal e ajuda. Cada uma conferível na prévia.

## Decisões tomadas sozinho (e o custo se estiverem erradas)

- Período do tempo de atendimento: últimos 3 meses (o Painel de prazos usa 6). Custo baixo: é uma constante.
- Valor do tempo = média (não mediana), igual à do Painel de prazos, para os números baterem. Média pode ser puxada por um caso
  extremo; trocar por mediana é uma função.
- Referência do tempo = soma dos prazos de aprovação e de atendimento do Tipo. Se a Diretoria quiser outra referência, muda o
  texto e um cálculo.
- Janela da agenda = hoje + 6 dias, não "segunda a domingo", para nunca ficar vazia na sexta à noite. Custo baixo.
- Data da atividade = `fim_previsto` (o prazo), não o início. Se a Diretoria quiser o início também, é um item a mais.
- Pendências resumidas mostram só a primeira pendência do app; "Ver tudo" leva ao app. Se a Diretoria quiser a lista aberta
  num clique, basta um `<details>` por app.
- "Em construção" fica num `<details>` fechado no rodapé.
- Novo campo `agendaDaPessoa` na lista de fontes em vez de filtrar a agenda completa pela pessoa: evita ler a agenda inteira
  e ler o e-mail em campos de texto de outro módulo (ADR-055). Se errado, fica só uma função a mais por módulo.
- Não usar `AtalhosSecoes` (a tela é de leitura rápida, não um painel de análise).

## Critérios de pronto (na prévia, com dados fictícios)

1. Como Diretoria: dois cartões de indicador (tempo e execução com Despesa e Receita), agenda e pendências lado a lado,
   Seus apps e Administração em seções separadas, sem contagem de apps em destaque.
2. Como Coordenação: execução só com "Despesa dos seus serviços"; tempo só das requisições do escopo.
3. Como pessoa sem permissão de orçamento nem de painel de prazos: nenhum cartão de indicador; o resto aparece.
4. Agenda: só atividades em que a pessoa é responsável e publicações dos pedidos dela; uma atrasada aparece no topo com texto.
5. Pendências: uma linha por app, "Ver tudo" leva ao lugar certo.
6. Tema claro e escuro, celular, teclado; nenhum nome próprio nos textos (`tests/nucleo/sem-nomes-proprios.test.ts`).
7. `npm run verificar` e `npm run build` verdes.
