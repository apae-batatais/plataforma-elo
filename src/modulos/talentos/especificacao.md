# Especificação — Módulo Talentos

- Situação: especificada (proposta #296), aguarda aprovação da Diretoria. Quatro entregas.
- Dono do produto: Diretoria
- Decisão de arquitetura: ADR-041 (login público do candidato)
- Id do módulo: `talentos` · planilhas `talentos` e `talentos_candidatos` · rota da equipe `/talentos` ·
  rota pública do candidato `/candidato` (nome na tela: Talentos)

## Objetivo

Conduzir uma vaga inteira dentro do Elo: o candidato (de fora da instituição) mantém o currículo,
vê as vagas abertas, candidata-se e acompanha a fase; o RH cadastra cargos, o questionário de fit
cultural, os modelos de etapas e as vagas; RH e o coordenador da área veem, lado a lado, o histórico do
candidato e a **faixa de aderência** ao perfil do cargo. Prova de sucesso: abrir uma vaga, receber
candidaturas, triar por aderência e levar cada pessoa pelas etapas, sem planilha por fora.

Para quem: **candidato** (conta própria, sem Google), **RH/DP** (conduz tudo) e **coordenador da área**
(acompanha só as vagas da própria área).

## Usuários e permissões

O candidato **não é usuário do Núcleo** (ADR-041): não tem perfil nem permissão; só alcança o que tem o
próprio `candidato_id`. A equipe entra pelo Google, como em todo o Elo.

| Perfil | Pode | Permissão |
| --- | --- | --- |
| RH de Talentos (perfil novo `rh_talentos`) | Cadastrar cargos, características, perguntas, modelos de etapas e vagas; ver todos os candidatos e o banco de talentos; levar candidaturas pelas etapas | `talentos.cadastros.gerenciar`, `talentos.candidatos.ler`, `talentos.candidaturas.conduzir` |
| Coordenação de vaga (perfil novo `coordenador_talentos`, atribuído com escopo de **área**) | Ver as vagas da própria área e os candidatos delas, só leitura | `talentos.candidatos.ler` (escopo área) |
| Diretoria | Ver tudo, só leitura | `talentos.candidatos.ler` |
| Administração da plataforma | Atribuir os perfis novos (como em qualquer perfil) | — |

Quem vê quem:

- Coordenação só enxerga vaga cuja `area` esteja no escopo da atribuição e as candidaturas dela;
  candidato do banco de talentos e vagas de outras áreas não aparecem. Teste: coordenador da área A
  não vê vaga, candidatura nem currículo da área B.
- **Abrir o currículo de um candidato** (RH, Diretoria ou coordenação) registra auditoria
  `acao: 'leitura'`. A lista só mostra nome, cargo/vaga, etapa e faixa.
- **As respostas do questionário nunca saem do servidor** para tela nenhuma (nem a do candidato depois
  de enviar): só as faixas por característica. A coluna `valor` é `sigilo: 'sensivel'`.
- **Candidato** lê e altera só o que é dele; o servidor confere o `candidato_id` da sessão em todo caso
  de uso. Candidato nunca vê dado de outro candidato, nem a faixa de aderência dele próprio
  (decisão 3: a faixa orienta quem decide, não quem responde).

## Entidades

Todas declaradas com `definirTabela` e registradas para "Preparar estrutura". Nada é apagado (regra 6):
encerrar é `ativo = FALSE`, `situacao` ou, para dado pessoal vencido, **anonimizar** (ADR-041).

### Planilha `talentos` (sem dado de pessoa)

| Aba | O que guarda | Sigilo |
| --- | --- | --- |
| `Cargos` | `nome`, `descricao`, `edicao_questionario`, `ativo` | — |
| `Caracteristicas` | `cargo_id`, `nome`, `descricao`, `nivel_esperado` (1 a 5), `ativo` | — |
| `Perguntas` | `cargo_id`, `caracteristica_id`, `texto`, `ordem`, `edicao`, `ativo` | — |
| `ModelosEtapas` | `nome`, `ativo` | — |
| `EtapasDoModelo` | `modelo_id`, `ordem`, `codigo` (catálogo ou `propria`), `nome`, `ativo` | — |
| `Vagas` | `titulo`, `cargo_id`, `area` (código da área), `descricao`, `modelo_id`, `situacao` (`rascunho`, `aberta`, `encerrada`), `abre_em`, `prazo_ate` (opcional), `ativo` | — |
| `EtapasDaVaga` | cópia das etapas do modelo no momento da abertura: `vaga_id`, `ordem`, `nome`, `ativo` | — |

### Planilha `talentos_candidatos` (tudo do candidato; drive restrito, ADR-018)

| Aba | O que guarda | Sigilo |
| --- | --- | --- |
| `Candidatos` | `email`, `nome`, `telefone`, `cidade`, `uf`, `resumo`, `senha_hash`, `email_confirmado_em`, `no_banco_desde` (consentimento), `ultima_atividade`, `falhas_de_login`, `bloqueado_ate`, `situacao` (`ativo`, `anonimizado`) | `email`, `nome`, `telefone`, `cidade`, `resumo`: pessoal; `senha_hash`: sensivel |
| `CodigosDeConta` | `candidato_id`, `tipo` (`confirmar`, `senha`), `codigo_hash`, `expira_em`, `usado_em` | `codigo_hash`: sensivel |
| `Formacoes` | `candidato_id`, `nivel`, `curso`, `instituicao_ensino`, `situacao`, `inicio`, `fim`, `ativo` | `curso`, `instituicao_ensino`: pessoal |
| `Experiencias` | `candidato_id`, `empresa`, `funcao`, `inicio`, `fim`, `descricao`, `ativo` | `empresa`, `funcao`, `descricao`: pessoal |
| `Consentimentos` | somente inclusão: `candidato_id`, `finalidade` (`guardar_curriculo`, `banco_de_talentos`), `versao_do_texto`, `em` | — |
| `Candidaturas` | `candidato_id`, `tipo` (`vaga` ou `banco`), `vaga_id` (vazio no banco), `cargo_id`, `situacao` (`em_andamento`, `contratado`, `encerrada`, `desistiu`), `etapa_ordem`, `criada_em` | — |
| `MovimentosCandidatura` | somente inclusão: `candidatura_id`, `de`, `para`, `por`, `em` | `por`: pessoal |
| `RespostasFit` | `candidatura_id`, `pergunta_id`, `edicao`, `valor` (1 a 5) | `valor`: sensivel |
| `Aderencias` | `candidatura_id`, `caracteristica_id`, `esperado`, `faixa` (`alta`, `media`, `baixa`), `calculada_em` | — |

Colunas de controle (`id`, `versao`, `ativo`, `criado_*`, `atualizado_*`) em todas, como no Núcleo.
Ainda: o candidato é lembrado da retenção em `Candidatos.ultima_atividade`; a anonimização troca o
conteúdo das colunas `pessoal`/`sensivel` e muda `situacao` (ADR-041, item 7).

## Regras de negócio (com teste)

**Conta e acesso (entrega 1)**

1. Criar conta pede nome, e-mail e senha com no mínimo 10 caracteres; e-mail já usado não revela que
   existe ("Se o e-mail puder ser usado, enviamos o link de confirmação"). Sem confirmar o e-mail, o
   candidato entra mas não se candidata nem entra no banco.
2. O código de confirmação (24 h) e o de nova senha (1 h) são de uso único; só o hash é guardado; código
   vencido ou usado é recusado com texto neutro.
3. Cinco senhas erradas seguidas bloqueiam o login por 15 minutos; erro de e-mail e de senha têm a
   mesma mensagem. No máximo um e-mail de confirmação ou de nova senha por endereço a cada 5 minutos.
4. A sessão do candidato não abre nenhuma página da equipe e a sessão Google não abre as páginas do
   candidato. A sessão de uma instituição não vale em outra (ADR-012).
5. Sem remetente de e-mail na instituição, a criação de conta é recusada com explicação (ADR-041, 4).
6. Candidato só lê e altera linhas com o próprio `candidato_id`. Cada gravação usa `atualizar` com a
   versão lida e audita as colunas alteradas, nunca os valores.
7. Currículo: dados de contato (nome, telefone, cidade/UF, resumo), formações e experiências, quantas
   quiser. Remover uma formação ou experiência põe `ativo = FALSE`. Data de fim anterior à de início é
   recusada. Nenhum campo pede dado sensível.
8. **Banco de talentos:** o candidato escolhe entrar, com consentimento registrado (texto e versão) e
   pode sair a qualquer hora (nova linha de consentimento retirado, `no_banco_desde` vazio). RH só vê
   no banco quem consentiu. O currículo é visível à equipe apenas quando há candidatura ou consentimento.
9. **Retenção:** 24 meses desde `ultima_atividade`. Trinta dias antes, aviso por e-mail ("entre para
   manter seus dados"; entrar já renova). Vencido, a tarefa `talentos.retencao` anonimiza (ADR-041, 7),
   pula candidato com candidatura em andamento em vaga aberta e roda de forma idempotente. Teste com
   relógio simulado: dia 729 não anonimiza, dia 731 anonimiza, número de candidaturas e faixas
   permanecem, e o login deixa de funcionar.
10. "Encerrar minha conta" anonimiza na hora, pedindo a senha, depois de mostrar o que acontece.
11. A equipe nunca recebe `senha_hash`, `codigo_hash` nem `falhas_de_login` (colunas fora dos casos de
    uso de leitura da equipe). Teste: o corte de colunas do currículo para RH.

**Cargos, questionário e aderência (entrega 2)**

12. RH cadastra cargos, as características de cada um (nome, descrição e **nível esperado de 1 a 5**) e
    as perguntas, cada uma ligada a **uma** característica. O Elo não traz conteúdo de pergunta nem de
    característica: quem escreve é o RH. Metodologia de terceiro (DISC, Big Five etc.) fica fora.
13. Resposta de cada pergunta: escala de concordância de 5 pontos ("Discordo totalmente" a "Concordo
    totalmente"). O questionário só pode ser enviado completo.
14. Editar texto de pergunta ou característica **depois de haver respostas** cria nova edição do
    questionário do cargo (`edicao_questionario` soma 1; a pergunta antiga fica `ativo = FALSE`).
    Respostas antigas continuam ligadas à edição em que foram dadas. Um cargo só abre vaga se tiver ao
    menos uma característica com ao menos duas perguntas.
15. **Aderência por característica = média das respostas dela comparada ao nível esperado.** Com
    `d = média − esperado`: **alta** se `d ≥ −0,5`; **média** se `−1,5 ≤ d < −0,5`; **baixa** se
    `d < −1,5`. Gravada em `Aderencias` no envio, com o `esperado` da época, e mostrada **só como
    faixa**, nunca como número nem como nota geral. Sem resultado "geral" nem ranking: a tela mostra
    uma faixa por característica. Os limites ficam numa constante testada.
16. Refazer o questionário (nova edição ou a pedido do candidato, no máximo uma vez a cada 30 dias)
    cria novas respostas e novas faixas; as antigas ficam no histórico, só a mais recente aparece.
17. Quem vê as faixas: `talentos.candidatos.ler` (com o escopo de área, na candidatura de vaga). O
    candidato não vê as faixas dele. As respostas numéricas nunca são exibidas (regra de "quem vê").

**Vagas, etapas e andamento (entrega 3)**

18. **Catálogo base de etapas:** triagem de currículo, testes, dinâmica em grupo, entrevista com RH,
    entrevista com o gestor, proposta e admissão. O RH também cria etapas **próprias** com nome livre.
    Um modelo tem de 1 a 6 etapas, em ordem, e o RH reordena, troca e remove (remover é `ativo = FALSE`).
19. Abrir uma vaga exige cargo, área, descrição e um modelo. **Ao abrir, as etapas do modelo são
    copiadas** para `EtapasDaVaga`: mudar o modelo depois não altera vagas já abertas.
20. Candidatar-se a vaga aberta exige conta confirmada, currículo com ao menos uma formação ou
    experiência e o questionário do cargo respondido (regra 13). Uma candidatura por candidato e vaga.
    Vaga encerrada ou com `prazo_ate` vencido não recebe candidatura.
21. **Entrada no banco de talentos** é uma candidatura `tipo = banco`, ligada ao cargo, **sem etapas**:
    só o questionário. Exige o consentimento da regra 8.
22. A candidatura começa na primeira etapa. RH (`talentos.candidaturas.conduzir`) avança, volta ou
    encerra; cada mudança grava um `MovimentosCandidatura` (quem, de, para, quando). Encerrar tem os
    motivos "Não seguiu no processo" e "Desistiu"; chegar ao fim do modelo e marcar "Contratado"
    encerra a candidatura. Coordenação só lê (decisão 4).
23. O candidato vê só o **nome da etapa atual** e a situação ("Em andamento", "Processo encerrado para
    esta vaga", "Contratado"). Nunca vê motivo, faixa, comentário nem movimento detalhado.
24. Encerrar uma vaga encerra as candidaturas em andamento dela ("Processo encerrado para esta vaga").
25. A lista "Vagas disponíveis" é pública e mostra só vagas `aberta` e dentro do prazo, com título, área
    e descrição; nada de candidato.

**Agente de IA (entrega 4, só depois de a Diretoria escolher o serviço; ver decisão 8)**

26. O agente **só organiza** o que o candidato fala (voz, transcrita no navegador) ou digita em campos do
    formulário do currículo. Devolve valores propostos; **nada é salvo até o candidato revisar e
    clicar em "Confirmar e salvar"**. O agente não vê dado de outros candidatos, nem faixas, nem
    perguntas do fit cultural, nem explica essas perguntas.
27. O serviço externo recebe apenas o texto da conversa e o formato dos campos, **sem nome, e-mail,
    telefone nem id** do candidato. A resposta é validada por esquema (zod) e recusada se vier fora dele.
28. **Currículo enviado:** PDF ou Word, até 5 MB, tipo conferido no servidor. O texto é extraído no
    servidor, enviado ao agente e o **arquivo é descartado** (nunca gravado). Se a leitura falhar ou vier
    incompleta, o formulário abre com o que foi lido e o candidato completa à mão. Nada é gravado sem
    confirmação.
29. Limite de uso por candidato (decisão 9) e erro do serviço nunca bloqueia o preenchimento manual.
    Sem serviço configurado ou em demonstração, o agente responde com texto fictício fixo.

## Telas

Peças de `src/ui/`: `CabecalhoPagina`, `Secao`, `Etiqueta`, `EstadoVazio`, `Aviso`, `Campo`, `Botao`,
`BotaoEnviar`, `Confirmar`, `TabelaDados`, `CampoDeBusca`, `Janela`. Nenhuma peça nova no Núcleo. Todo
texto sem nome próprio de instituição. Gráficos: **nenhum**; só contagens ("12 candidaturas") em texto.

### Área do candidato (`/candidato`, pública, layout próprio sem o menu da equipe)

**C1. Vagas disponíveis** (primeira tela, sem login)
- Quem e o quê: qualquer pessoa que quer ver se há vaga. Caminho: abrir o link → ler a vaga (1 clique) →
  "Quero me candidatar" (leva a entrar ou criar conta).
- Primeira dobra: título, frase "Veja as vagas abertas e envie seu currículo", lista de cartões (título,
  área, resumo) e botões **Entrar** e **Criar conta**. Ação principal: **Quero me candidatar**.
- Estados: sem vagas ("Não há vagas abertas agora. Você pode entrar no banco de talentos." com o botão
  **Entrar no banco de talentos**); erro ("Não conseguimos carregar as vagas. Tente de novo.").

**C2. Criar conta e entrar**
- Campos: nome, e-mail, senha (com **Mostrar senha**), todos obrigatórios; dica "Mínimo de 10 caracteres.
  Use uma frase fácil de lembrar."; rótulos sempre visíveis; ao dar erro, o que foi digitado fica
  (menos a senha). Texto de privacidade em linguagem simples, link "Como usamos seus dados".
- Depois de criar: "Enviamos um link para <e-mail>. Confirme para se candidatar." com **Reenviar link**
  (liberado após 5 minutos). **Esqueci minha senha** pede o e-mail e responde sempre igual.
- Erros: "E-mail ou senha incorretos." ; bloqueio: "Muitas tentativas. Tente de novo em 15 minutos."

**C3. Meu currículo** (início depois de entrar)
- Quem e o quê: candidato que quer manter o histórico. Primeira dobra: faixa "Falta você" (confirmar
  e-mail, completar formação ou experiência), contato, e as seções **Formação** e **Experiência** com o
  botão **Adicionar formação** / **Adicionar experiência** (abre `Janela`, 1 formulário curto). Salva a
  cada formulário; "Salvo" confirma, erro mantém o que foi digitado.
- Seção **Banco de talentos**: caixa de consentimento em texto claro e botão **Entrar no banco de
  talentos** (e **Sair do banco**). Seção **Privacidade**: "Seus dados ficam guardados por 24 meses desde
  a sua última atividade" e **Encerrar minha conta** (ação sem volta; a janela explica que dados pessoais
  são anonimizados e pede a senha).
- Celular: coluna única, botões largos; teclado: ordem contato → formação → experiência → banco.

**C4. Questionário de fit cultural**
- Aparece ao candidatar-se ou entrar no banco. Uma pergunta por bloco, escala de 5 opções em rádio com
  rótulos escritos; barra "Pergunta 3 de 12"; **Salvar e continuar depois** (rascunho local, não
  grava resposta incompleta); botão **Enviar respostas**. Depois: "Respostas enviadas. Obrigado." (sem
  faixa, sem nota).

**C5. Minhas candidaturas**
- Lista de cartões: vaga ou "Banco de talentos · <cargo>", etapa atual em `Etiqueta` ("Entrevista com
  RH") ou situação final; data. Vazio: "Você ainda não se candidatou. Veja as vagas disponíveis." com
  botão. Ação principal: **Ver vagas disponíveis**.

(Entrega 4) **C6. Assistente no currículo**: botão **Preencher com ajuda** em C3; caixa de texto e botão
de microfone ("Fale ou digite: onde você estudou e trabalhou"); resultado em formulário editável com
**Confirmar e salvar** e **Descartar**; opção **Enviar meu currículo (PDF ou Word, até 5 MB)**. Estados:
"Não consegui ler tudo. Complete o que faltou." e "O assistente está indisponível. Você pode preencher à mão."

### Área da equipe (`/talentos`, login Google)

Menu: **Vagas**, **Candidatos**, **Banco de talentos**, **Cargos** e **Modelos de etapas** (os dois últimos
só `cadastros.gerenciar`).

**T1. Vagas** (início). Quem: RH e coordenação. Primeira dobra: faixa "Precisa de você" (vagas sem
candidato avançando há mais de 15 dias, candidaturas na primeira etapa); lista de vagas com situação,
área, nº de candidaturas e etapa com mais gente; botão **Nova vaga** (só RH). Coordenação vê só as da
própria área. Vazio: "Ainda não há vagas. Cadastre o primeiro cargo e o modelo de etapas."
- **Vaga** (detalhe): colunas por etapa com os candidatos (nome, faixa por característica em
  `Etiqueta`); botões **Avançar**, **Voltar etapa** e **Encerrar candidatura** (só RH); **Encerrar vaga**
  é ação sem volta, confirmada com o número de candidaturas afetadas. Em celular, as etapas viram
  seções empilhadas.
- **Nova vaga**: cargo, área, título, descrição, modelo de etapas, prazo (opcional); **Abrir vaga** (a
  janela mostra as etapas que serão copiadas) ou **Salvar rascunho**.

**T2. Candidatos**: busca por nome, filtros (cargo, etapa, faixa). Ao abrir (auditado), **currículo e
aderência lado a lado**: formações e experiências à esquerda; à direita, uma linha por característica
("Trabalho em equipe · esperado 4 · Aderência alta") **sem números de resposta**; abaixo, o histórico de
movimentos. Em celular, as duas colunas empilham, aderência primeiro.

**T3. Banco de talentos**: lista dos que consentiram, filtros por cargo, cidade e faixa; mesmo detalhe.

**T4. Cargos** (RH): lista; ao abrir, características (nome, descrição, nível esperado de 1 a 5, com
a legenda "1 = pouco necessário · 5 = essencial") e perguntas ligadas a cada uma, com **Adicionar
pergunta**. Alerta antes de salvar uma mudança com respostas existentes: "Já há respostas. Esta mudança
cria uma nova edição do questionário; as respostas antigas continuam valendo para quem respondeu antes."
Pré-visualização **Ver como o candidato vê**.

**T5. Modelos de etapas** (RH): lista de modelos; editor com as etapas em ordem, **Adicionar etapa**
(escolhe do catálogo ou **Etapa própria**), setas para reordenar, aviso ao chegar a 6 ("Modelos com mais
de 6 etapas deixam o processo longo.").

**Estados comuns:** sem permissão (padrão do Elo); gravando (botão desabilitado com texto "Salvando…");
conflito de versão ("Outra pessoa alterou este registro. Atualize a página e refaça a mudança.").

**Sugestões de melhoria de experiência (a Diretoria decide):** aviso por e-mail ao candidato a cada
mudança de etapa; lista "vagas parecidas" para quem ficou fora; mostrar ao RH há quantos dias a pessoa
está parada na etapa; modelo de e-mail de retorno. Entram no roadmap.

## Mudanças fora da pasta do módulo (precisam da aprovação da Diretoria)

1. **Núcleo, sessão:** nova sessão do candidato (`src/nucleo/sessao/candidato.ts`, JWT com `aud`,
   chave derivada do segredo atual) e hash de senha; ADR-041.
2. **Rotas públicas** `src/app/(candidato)/candidato/`, com layout próprio; as rotas da equipe em
   `src/app/(elo)/talentos/`.
3. **Registro do app** (`src/plataforma/registro-modulos.ts`), ícone, cor (`globals.css` e
   `docs/identidade-visual.md`; cor testada nos dois temas e confirmada na prévia), perfis novos
   `rh_talentos` e `coordenador_talentos`, planilhas novas pelo "Preparar estrutura" (ADR-018).
4. **Tarefas da rotina:** `talentos.retencao` (aviso e anonimização), no padrão `conhecimento.avisos`
   (ADR-027); e-mail de confirmação, de nova senha e de aviso pela peça `src/nucleo/email/`.
5. **Pendências na tela inicial:** o RH vê candidaturas aguardando a primeira etapa (mesmo canal dos outros apps).
6. **Ajuda** (`src/app/(elo)/ajuda/`): passo a passo de cada tela da equipe, por perfil; texto de
   privacidade do candidato revisado pela Diretoria (e, antes de dado real, pelo encarregado de dados).
7. **Entrega 4:** dependências novas para ler PDF e Word no servidor e um contrato `AgenteDeFormulario`
   (implementação do serviço escolhido e implementação em memória para testes).

## Eventos
Nenhum nesta proposta (`publica: []`, `consome: []`).

## Indicadores
Nenhum indicador da plataforma. As contagens por vaga e por etapa são calculadas ao abrir a tela.

## Fica de fora (vai para o `docs/roadmap.md`)
- Login do candidato por celular (SMS ou WhatsApp), que exige serviço pago de envio.
- Contratação ligada ao Cadastro de pessoas (admissão); a candidatura "Contratado" só encerra o processo.
- Aviso por e-mail ao candidato a cada mudança de etapa; agenda de entrevistas.
- Pergunta com pontuação invertida, vários pesos por característica, nota geral ou ranking.
- Agente de IA que explique as perguntas do fit cultural (descartado), voz por WhatsApp (descartado).
- Eliminação total (apagar de verdade) em vez de anonimização.

## Frentes
- **regras e dados:** abas, sessão e conta do candidato, currículo, banco, retenção, cargos, questionário,
  aderência, modelos, vagas, andamento, agente (entrega 4), auditoria e testes de quem vê e quem altera.
- **telas:** área do candidato, área da equipe, ícone e cor, pendência na tela inicial, Ajuda.
- **infraestrutura:** rota pública, uso da peça de e-mail, tarefa agendada, planilhas novas e, na entrega
  4, o serviço de IA (custo, chave por instituição ou da Operadora, transferência internacional na LGPD).

## Entregas (ordem de construção)
Cada uma se confere sozinha na prévia. As sub-issues são abertas ao começar cada entrega.
1. **Conta, currículo e banco de talentos** (regras 1 a 11; C1 só com a mensagem de "ainda sem vagas",
   C2, C3; T2 e T3 só com currículo, sem faixa).
2. **Cargos, questionário e aderência** (regras 12 a 17; C4; T4; faixas em T2 e T3; o banco passa a
   exigir o questionário).
3. **Vagas, modelos de etapas e páginas do candidato** (regras 18 a 25; C1 completa, C5, T1, T5).
4. **Agente de IA** (regras 26 a 29; C6). Só começa depois da decisão 8.

## Decisões tomadas sozinho (com o custo se estiverem erradas)
1. **Dois perfis novos** (`rh_talentos` e `coordenador_talentos`). Custo: se a instituição quiser usar
   perfis existentes, é troca de nome e de permissão.
2. **Banco de talentos = candidatura `tipo = banco` ligada a um cargo**, sem vaga e sem etapas, em vez
   de uma "vaga de banco". Custo: se a Diretoria quiser vaga de banco visível na lista pública, é uma
   coluna e uma tela a mais.
3. **Candidato não vê a própria faixa de aderência.** Custo: se a Diretoria quiser mostrar, é uma
   tela; o risco é a pessoa ajustar respostas ao perfil.
4. **Coordenação só lê** (não move candidatos). Custo: dar a ela a permissão de conduzir é
   uma linha, mas o escopo de área já está pronto.
5. **Limites da faixa de aderência** (−0,5 e −1,5 sobre a média) e **escala de 5 pontos, nível esperado
   de 1 a 5**: a proposta pediu "faixa" sem definir o corte. Custo: constante testada, fácil de mudar,
   mas muda o resultado de quem já respondeu só nas próximas respostas.
6. **Última atividade inclui entrar na conta**, e aviso por e-mail 30 dias antes do vencimento (a
   Diretoria escolheu "24 meses, sem renovação"; o aviso e o "entrar renova" não estavam na resposta).
   Custo: se a Diretoria quiser prazo fixo da última candidatura, é ajustar a data usada.
7. **Currículo enviado é lido e descartado** (arquivo não é guardado) e **não se coletam CPF, nascimento
   nem dado sensível**. Custo: se o RH precisar do arquivo original, é nova decisão de LGPD e de espaço.
8. **Entrega 4 espera a escolha do serviço de IA**: a proposta não define qual, nem quem paga. A
   Diretoria precisa abrir uma pendência para escolher o serviço, o custo mensal e registrar a
   transferência internacional. Custo: sem isso a entrega 4 fica parada; as outras três não dependem dela.
9. **Limite de 20 usos do agente por candidato por dia** (controle de custo). Custo: constante.
10. **Lista "Vagas disponíveis" é pública**, sem login. Custo: se a Diretoria preferir só para
    cadastrados, é apenas proteger a rota; perde-se alcance.
11. **Ao abrir, as etapas do modelo são copiadas para a vaga** (regra 19), para o histórico do
    candidato não mudar quando o modelo muda. Custo: editar o modelo não corrige vaga já aberta.
12. **Nome técnico `talentos`** e duas planilhas. Custo: renomear depois mexe em planilhas criadas.

## Critérios de pronto (na prévia, com dados fictícios)
- [ ] Criar conta, confirmar o e-mail (e-mail fictício), entrar, bloqueio após cinco erros.
- [ ] Preencher o currículo, entrar e sair do banco; "Encerrar minha conta" anonimiza.
- [ ] Como RH: ver o candidato do banco e abrir o currículo (auditoria de leitura registrada).
- [ ] Cargo com características e perguntas; candidato responde; RH vê só faixas, nunca números.
- [ ] Modelo de etapas (até 6, com etapa própria); vaga aberta usa o modelo; candidato vê a etapa.
- [ ] Coordenador da área A não vê vaga nem candidato da área B.
- [ ] Teste de retenção: dia 729 mantém, dia 731 anonimiza; candidato A não lê dado de B.
- [ ] Tema claro e escuro, celular e teclado; Ajuda atualizada; sem nomes próprios.
- [ ] Entrega 4: agente organiza o texto, nada grava sem "Confirmar e salvar"; arquivo descartado.
- [ ] `npm run verificar` e `npm run build` verdes em cada entrega.
