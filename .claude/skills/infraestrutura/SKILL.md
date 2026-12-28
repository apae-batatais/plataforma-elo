---
name: infraestrutura
description: Hospedagem, publicação, automações do GitHub e integrações com o Google no Elo. Use ao mexer em workflows, publicação na Netlify, Secrets, permissões do Google ou em qualquer decisão de infraestrutura.
---

# Infraestrutura do Elo

## Onde roda

- Next.js na Netlify (ADR-011, ADR-017). Plano gratuito: cerca de 15 de 300 créditos por
  publicação oficial; por isso a publicação oficial é semanal e agendada (ADR-019).
- Dados em migração do Google Planilhas para Postgres no Neon, um banco por instituição (ADR-042,
  antecipa a ADR-017); anexos e fotos continuam no Google Drive por conta de serviço (ADR-011,
  ADR-014, ADR-018). Enquanto a migração não termina módulo a módulo, parte dos dados ainda está
  nas planilhas.
- Demonstração e prévias: dados na memória de cada cópia do servidor (a Netlify roda várias). Os
  dados fictícios usam ids previsíveis (`src/nucleo/armazenamento/ids-previsiveis.ts`), iguais em
  todas as cópias; o que se cadastra na demonstração pode sumir no clique seguinte.
- Desenvolvimento só na nuvem (ADR-010): a Diretoria não roda nada no computador.

## Workflows (`.github/workflows/`)

| Workflow | Para quê |
| --- | --- |
| `verificar.yml` | Tipos, lint, fronteiras, testes e build em todo PR e na main (também chamado pela Aprovação depois de cada merge) |
| `publicar.yml` | Prévia em todo PR; versão oficial agendada (sexta, 17h43, fora da hora cheia; sábado 10h17 só se a de sexta não disparou: #435) ou à mão, só com motivo e a palavra `PUBLICAR` (#291) |
| `fluxo.yml` | Etapa da proposta (etiqueta `etapa: …`) e cartão no quadro |
| `claude-arquiteto.yml` | Claude Code especifica quando a proposta é aberta |
| `aprovacao.yml` | "Approve" da Diretoria: confere o tipo do PR, merge, cartão e chamada do Desenvolvedor; "Request changes": ajuste |
| `claude-desenvolvedor.yml` | Claude Code constrói a proposta com especificação aprovada |
| `claude.yml` | Pedido livre com "@claude" num comentário |
| `fila.yml` | Fila de construção (ADR-031): no máximo 3 entregas em construção, sem repetir app quando há alternativa, na ordem das etiquetas de prioridade (#317); pausa com a etiqueta `cota: pausa` |
| `atualizar-pr.yml` | Depois de cada merge, confere os PRs de proposta abertos e une com a main os que ficaram em conflito (também à mão, com o número do PR) |
| `vencimentos.yml` | Aviso semanal de chave perto de vencer (`.github/chaves.json`) |
| `nota-esteira.yml` | Comentário de esteira do DevOps (issue ou PR), publicado pelo `GITHUB_TOKEN` como `github-actions[bot]`, não com o acesso da Diretoria (issue #314) |

Cuidados:

- **Minutos do Actions** (plano gratuito: 2.000/mês em repositório privado; cada execução é cobrada
  arredondando para cima, no mínimo 1 minuto): job pulado por `if` não gasta; PR só de `.md` não roda
  Verificar nem prévia; no PR o build fica só na prévia; `node_modules` em cache. Ao criar workflow,
  filtre no `if` do job os eventos que não fazem nada.
- **Repositório público de novo desde 16/12/2026 (ADR-050):** os minutos não são cota limitante e a
  trava de 70%/85% da ADR-031 fica suspensa. Confira a visibilidade real
  (`gh api repos/<dono>/<repo> --jq .visibility`) antes de calcular cota ou abrir pendência `cota: pausa`.
  O item abaixo (ADR-046) é histórico.
- **Repositório privado de novo desde 10/12/2026 (ADR-046; foi público de 17/11 a 10/12, ADR-032):**
  cota de 2.000 minutos por mês, gasto em US$ 0; consumo no raio-x e trava da ADR-031 valendo.
  Gatilho por issue, comentário ou revisão continua conferindo o autor (`diretoria823` ou automação);
  PR de fork nunca recebe Secrets. Na `main`, o Verificar pula o que já passou no PR com o mesmo conteúdo.
- **Cota acabou em 16/11/2026** (organização com limite de gasto US$ 0: tudo para até o dia 1º).
  Consumo estimado de 1º a 16/11: Verificar ~580 min, Publicar (prévias) ~390, Desenvolvedor ~350,
  Arquiteto ~150, Atualizar PR ~150; Tipo do PR e Fluxo ~1 min por execução, mas centenas de
  execuções. Regras desde então: trabalho curto filtra no `if` do job tudo o que não muda nada
  (etiqueta que não é de tipo, envio de código no Tipo do PR); agente só instala dependências e
  verifica quando o PR muda código (especificação é só `.md`). Ao criar workflow, estime as
  execuções por dia × 1 minuto antes de ligar; agendamento frequente (ex.: a cada 15 min) não cabe.
- **Raio-x de consumo** (ADR-031): `node .github/scripts/consumo.mjs execucoes.json` com as execuções do mês
  dá o gasto estimado por automação e a faixa (normal, aviso acima de 70%, pausa acima de 85%). Na
  pausa, abra uma "pendência da Diretoria" com a etiqueta `cota: pausa`; com o "pode seguir", feche-a
  e rode a Fila.
- Ações feitas com o `GITHUB_TOKEN` não disparam outros workflows (exceto `workflow_dispatch`).
  Quem precisa encadear passos chama o próximo direto (veja `aprovacao.yml`).
- Funções dos workflows ficam em `.github/scripts/` (`fluxo-quadro.mjs`, `vencimento-chaves.mjs`, `agentes.mjs`, `fila.mjs`, `consumo.mjs`), com teste em `tests/fluxo/`.
- **Falha de agente é assunto do DevOps, nunca da Diretoria.** Todo workflow que roda o Claude Code
  termina com o passo "Marcar a falha" (`if: failure()`), que põe a etiqueta "falha de agente" na
  issue ou no PR, sem comentar. Workflow de agente novo leva o mesmo passo. No raio-x, o DevOps
  procura essa etiqueta, lê o registro, roda de novo a execução que falhou (re-run dos jobs que
  falharam) ou corrige, e tira a etiqueta. Só leva à Diretoria o que for prioridade, escopo ou custo
  (ou falta de crédito, permissão ou chave, que só ela resolve).
- **Espera dentro da rodada.** Nas automações do GitHub, quando o agente encerra a resposta a rodada
  acaba: ninguém volta para continuar, e o aviso do `Monitor` nunca chega (#343: "Aguardando o fim dos
  testes; sigo quando o monitor avisar" e fim). Quem roda `npm run verificar` (Desenvolvedor, Aprovação,
  Atualizar PR) inicia os testes em segundo plano e espera em primeiro plano, com chamadas do Bash de
  até 9 min, sem encerrar a resposta (o prompt de cada workflow traz o comando). O `Monitor` segue em
  `--allowedTools` só para não ser recusado; ferramenta fora da lista é recusada sem aviso.
- **Rodada sem PR.** O Desenvolvedor salva no fim todo ramo local com commits novos (nunca força;
  ramo divergente ou commit na `main` vão para `salvo/<ramo>-<rodada>`) e guarda o registro da
  sessão por 3 dias. O artefato fica num endereço que a rede da sessão do DevOps pode recusar: se não
  baixar, peça à Diretoria para abrir pelo navegador o trecho `permission_denials` e o `result`.
- **Acesso de 1 hora.** O acesso do agente ao GitHub (push, `gh`) é a permissão do aplicativo do
  Claude e vale 1 hora; não se renova na rodada (#343, 13/12/2026: "Bad credentials" depois de 2h).
  Por isso o Desenvolvedor roda só os testes do que alterou durante o trabalho e a suíte completa uma
  vez, no fim. Se o acesso vencer, ele grava o texto do PR em `/tmp/pr-<issue>.md`, e o passo
  "Plano B" comenta na issue os ramos salvos e esse texto: o DevOps atualiza o ramo com a `main`,
  verifica e abre o PR. PR aberto pela sessão do DevOps fica no nome da Diretoria, que não pode dar
  "Approve" no próprio PR: o merge vem do "aprovado" dela na conversa.
- **Merge recusado depois do "Approve"** (conflito ou outro motivo técnico): a Aprovação chama a
  atualização ou marca "falha de agente"; o DevOps conclui o merge, porque a aprovação já foi dada.

## Secrets e variáveis (nomes; os valores você nunca recebe nem pede)

| Nome | Tipo | Para quê |
| --- | --- | --- |
| `QUADRO_TOKEN` | Secret | Quadro do GitHub Projects |
| `CLAUDE_CODE_OAUTH_TOKEN` | Secret | Claude Code no GitHub (token da assinatura; vale um ano) |
| `NETLIFY_AUTH_TOKEN` | Secret | Publicação na Netlify |
| `NETLIFY_SITE_ID` | Secret | Publicação na Netlify (identificador do site; não vence) |
| `ROTINA_URL` | Secret | Endereço do site oficial, para a rotina agendada chamar (ADR-027; não vence) |
| `ROTINA_TOKEN` | Secret | Chave da rotina agendada (ADR-027; a mesma também vale como variável de ambiente na Netlify) |
| `META_APP_SECRET` | Secret | Segredo do app da Meta, para o Instagram automático (ADR-028; variável de ambiente na Netlify) |
| `ELO_CHAVE_CREDENCIAIS` | Secret | Cifra as credenciais do Instagram por instituição (ADR-028; variável de ambiente na Netlify; trocar invalida as credenciais já guardadas) |
| `NEON_API_KEY` | Variável de ambiente na Netlify | Cria o projeto de banco (Postgres) de cada instituição nova no Neon (ADR-042); cadastrada pela Diretoria em 02/12/2026 |
| `QUADRO_NUMERO` | Variable | Número do quadro "Elo" (não vence) |

- Credenciais do Google: só na Netlify.
- **Vencimentos: `.github/chaves.json`** (fonte única; datas informadas pela Diretoria, nunca
  valores). Toda segunda às 9h o workflow `vencimentos.yml` abre uma issue "pendência da
  Diretoria" para cada chave que vence em até 30 dias. Ao renovar, atualize a data no arquivo.
- Chave vencida faz o workflow falhar por falta de acesso: não rode de novo, peça a renovação.

## Regras

- Mudança de hospedagem, armazenamento, segurança ou integração é ADR nova.
- Mudança em workflow é testada no que der (função pura com teste) e explicada no PR com o
  risco se der errado.
- Nunca enfraqueça verificação, publicação ou permissões para "fazer passar".
- **Corpo de issue/comentário a partir de um arquivo, com `gh api`:** use `-F campo=@arquivo`
  (maiúsculo), nunca `-f campo=@arquivo` (minúsculo). `-f` manda o texto `@arquivo` literal; só `-F`
  lê o conteúdo do arquivo. Esse engano já quebrou o corpo de mais de uma pendência (issues #342,
  #374, #401 — corrigidas em 17/12/2026), colando só o caminho em vez do texto. Prefira passar o
  texto direto em `-f campo="$(cat arquivo)"` quando o conteúdo já está numa variável do shell.
