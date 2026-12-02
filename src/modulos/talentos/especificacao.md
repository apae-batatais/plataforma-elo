# Especificação — Módulo Talentos

- Situação: rascunho (em aprovação)
- Dono do produto: Diretoria
- Proposta: #296

## Objetivo

Gerir currículos e candidaturas de quem **não é funcionário** da instituição: banco de talentos,
cadastro de cargos com as características comportamentais esperadas, um questionário próprio de fit
cultural, vagas com processo seletivo configurável e um agente de IA que ajuda o candidato a
preencher o próprio currículo. Hoje isso acontece fora do Elo (planilha avulsa, e-mail, papel), sem
histórico organizado e sem jeito de comparar a aderência de um candidato ao perfil do cargo.

## Decisões da Diretoria (registro)

Tomadas na proposta (#296) e nos comentários de especificação:

1. Candidato tem **conta própria** no Elo (e-mail e senha, com confirmação por e-mail), sem relação
   com as contas Google da instituição. Login por celular (SMS ou WhatsApp) fica de fora por
   enquanto (custo de serviço pago) — vai para `docs/roadmap.md`.
2. O agente de IA entra já no desenho desta proposta, mesmo que a construção venha numa entrega
   separada (T4). Ele **só organiza o que o candidato fala/digita nos campos do formulário** (lê
   também um currículo já pronto enviado por upload); **não explica** as perguntas do questionário
   de fit cultural, para não influenciar a resposta.
3. Questionário de fit cultural é **próprio da instituição** (sem metodologia de terceiro como DISC
   ou Big Five). O RH cadastra, em tela, as características esperadas de cada cargo e as perguntas
   do questionário — o conteúdo não é escrito pelo Elo. A aderência do candidato aparece como
   **faixa (alta / média / baixa) por característica**, nunca como nota numérica, para ninguém
   decidir só pelo número.
4. RH/DP cadastra cargos e vê todos os candidatos; o **coordenador da área que abriu a vaga** vê só
   os candidatos da própria vaga.
5. Vaga de **banco de talentos** não tem pipeline de etapas: só a etapa do questionário de fit
   cultural (sem triagem, seleção nem entrevista). Vaga comum usa um **modelo de etapas**
   reutilizável, escolhido ao abrir a vaga; vagas diferentes podem usar modelos diferentes.
6. Catálogo-base de etapas (pesquisa de mercado: Gupy, Vagas.com, Senior e trabalhos acadêmicos da
   área) — triagem de currículo, testes, dinâmica em grupo, entrevista com RH, entrevista com o
   gestor da vaga, proposta/admissão —, no máximo 6 etapas por modelo; o RH também pode criar
   etapas próprias com nome livre.
7. Retenção de dado de candidato **não contratado**: 24 meses (2 anos) desde a última atividade
   (última candidatura, resposta ou acesso à conta); vencido o prazo sem nova atividade, o Elo
   **anonimiza** (tira nome, contato e documentos; guarda só números para estatística de vagas —
   "nada é apagado" continua valendo, agora como registro anônimo).
8. Upload de currículo pronto: PDF ou Word, até 5 MB. Se a leitura automática falhar ou vier
   incompleta, o formulário abre com o que foi lido e o candidato completa à mão — ele sempre revisa
   e confirma antes de salvar.
9. Nome do app: **Talentos**. Proposta registrada como uma issue só; o Arquiteto divide em entregas.
10. Ordem de construção: T1 (conta, currículo, banco de talentos) → T2 (cargos, fit cultural,
    aderência) → T3 (vagas, modelos de etapas, páginas do candidato) → T4 (agente de IA, incluindo
    leitura de currículo enviado).

## Mudança de arquitetura: o Elo ganha uma porta pública

Até hoje, toda entrada no Elo é pela conta Google institucional (`src/nucleo/sessao/google.ts`
exige `payload.hd === dominio`). O candidato não tem conta institucional — por isso o Talentos é a
**primeira tela pública** do Elo, com login próprio (e-mail e senha). Isso muda o Núcleo
(`src/nucleo/sessao/`) e tem registro em **ADR-041** (`docs/adr/041-login-publico-de-candidatos.md`),
que trata a segurança e a LGPD do dado de quem não é funcionário. Resumo do que muda:

- A sessão (`Sessao`, `src/nucleo/sessao/token.ts`) ganha um campo `tipo`: `'colaborador'` (como
  hoje, login Google) ou `'candidato'` (novo, login por e-mail e senha). Sessão sem `tipo` continua
  valendo como `'colaborador'` (compatibilidade com sessões já emitidas).
- Sessão de candidato **sempre** carrega a instituição (`instituicao`) em que ele se cadastrou —
  sem a exceção "sessão antiga sem instituição" que existe para colaboradores (não há candidato
  antigo). O isolamento entre instituições (ADR-012) vale igual para candidatos: o currículo e as
  candidaturas de alguém ficam só na planilha da instituição em que ele se cadastrou. Candidatando-se
  numa segunda instituição que também use o Elo, a pessoa cria outra conta lá, com outro currículo —
  consequência direta de "nenhuma tela ou caso de uso recebe planilhas de outra instituição"
  (ADR-012), que o Talentos herda sem criar exceção nova.
- Candidato **não passa pelo `Autorizador`** (perfil/escopo): não é um papel do Cadastro Único, é um
  ator à parte, sempre dono só do próprio registro. Os casos de uso do candidato pegam o
  `candidato_id` da própria sessão e nunca aceitam um id de fora dela — não existe "ver o currículo
  de outro candidato" para o próprio candidato, por desenho, não por checagem de permissão.
- RH/DP e coordenador continuam pelo `Autorizador` de sempre, com permissões novas (`talentos.*`,
  seção seguinte).

## Usuários e permissões

| Perfil | Pode | Permissão |
| --- | --- | --- |
| Candidato (sem perfil; dono do próprio registro) | Preencher e corrigir o próprio currículo; ver vagas abertas; candidatar-se; ver as próprias candidaturas e a fase atual; responder o questionário de fit cultural da vaga em que se candidata | — (identidade vem da sessão, não de permissão) |
| RH/DP | Cadastrar cargos, características e questionário; cadastrar modelos de etapas; abrir e encerrar vagas; ver todos os candidatos e a aderência de todos | `talentos.cargos.gerenciar`, `talentos.modelos_etapas.gerenciar`, `talentos.vagas.gerenciar`, `talentos.candidaturas.ver_todas`, `talentos.candidaturas.avancar` (escopo global) |
| Coordenador da área que abriu a vaga | Ver os candidatos e a aderência **só das vagas da própria área**; mover a fase da candidatura | `talentos.candidaturas.avancar` (escopo `area` ou `servico`, igual ao padrão de Coordenação de serviço) |
| Diretoria | Tudo o que RH/DP pode, mais indicadores do módulo | Herda `talentos.*` por já ter escopo global nos demais apps (igual aos outros módulos) |
| Administrador da plataforma | Nada de candidato nem de candidatura (dado de quem não é funcionário não é dele) | — |

`PERMISSOES_INICIAIS` ganha as linhas acima para os perfis `rh` (ou o perfil de RH/DP já existente,
a confirmar o código exato no Cadastro Único) e `coordenacao_servico`/`coordenacao_area`.

## Entidades (schema `talentos`, planilha própria)

Planilha nova, **`talentos`**, separada da dos funcionários (regra 5 do `CLAUDE.md`: dado sensível de
atendido ou, aqui, de candidato fica em planilha própria do módulo). Entra em
`Instituicao.planilhas.talentos` e em `TABELAS_DA_REDE`/cadastro da instituição, igual às demais
chaves.

### T1 — Candidato, currículo e banco de talentos

| Tabela | O que guarda | Sigilo |
| --- | --- | --- |
| `Candidatos` | nome, e-mail, hash da senha, confirmado (bool), criado/atualizado | `email`, `senha_hash` → `sensivel`; `nome` → `pessoal` |
| `TokensCandidato` | hash do token (confirmação de e-mail ou redefinição de senha), tipo, validade, usado | `sensivel` (todo o conteúdo) |
| `Curriculos` | candidato_id, resumo/objetivo, telefone, cidade, atualizado_em | `telefone`, `cidade` → `pessoal` |
| `FormacoesAcademicas` | candidato_id, curso, instituição de ensino, nível, situação, início, fim | `interno` (não é de atendido; é o próprio currículo, que o candidato já expôs ao se candidatar) |
| `ExperienciasProfissionais` | candidato_id, empresa, cargo, atividades, início, fim | `interno` |
| `ArquivosCurriculo` | candidato_id, id do arquivo no Drive, nome original, tipo, enviado_em | `pessoal` |

Regras de negócio:
1. **Cadastro**: e-mail (único entre candidatos **da mesma instituição**) e senha (mínimo 8
   caracteres). Senha gravada com hash (`scrypt` do Node, com sal — sem biblioteca nova, mesma
   lógica de `src/nucleo/credenciais/cifra.ts` para dado sensível). Conta criada como `confirmado =
   FALSE`.
2. **Confirmação por e-mail**: ao cadastrar, o Elo gera um token aleatório (`randomBytes`, como em
   `novoCodigoDeMidia`), guarda só o hash dele em `TokensCandidato` (tipo `confirmacao_email`,
   validade 48h) e envia o link pelo `EnviadorDeEmail` da instituição. Candidato não confirmado não
   entra (mensagem: "Confirme seu e-mail para entrar. Reenviar confirmação.").
3. **Entrar**: e-mail e senha conferidos contra o hash; sessão de candidato (`tipo: 'candidato'`,
   sempre com `instituicao`), validade igual à de hoje (8h).
4. **Esqueci minha senha**: mesmo mecanismo de token (tipo `redefinir_senha`, validade 2h);
   redefinir invalida tokens de redefinição anteriores do mesmo candidato.
5. Um candidato só lê e grava o próprio `Curriculos`, `FormacoesAcademicas`, `ExperienciasProfissionais`
   e `ArquivosCurriculo` — o caso de uso usa o `candidato_id` da sessão, nunca um id recebido do
   cliente.
6. **Banco de talentos**: candidato pode preencher e manter o currículo sem se candidatar a nenhuma
   vaga específica (ver T3 para a vaga "banco de talentos").
7. Upload de currículo pronto (PDF ou Word, até 5 MB): grava em `ArquivosCurriculo` e na pasta do
   candidato no Drive do módulo (`ArmazenamentoPastas`, mesma marca por instituição/candidato já
   usada em outros módulos); a leitura e o pré-preenchimento ficam para T4 — nesta entrega, o arquivo
   só é guardado.
8. **Retenção e anonimização** (decisão 7): rotina (`src/app/api/rotina`, como já existe para outras
   limpezas) roda periodicamente e, para candidato sem candidatura `em_andamento` nem acesso há mais
   de 24 meses, anonimiza `Candidatos` (nome → "Candidato anônimo", e-mail → vazio, remove o hash da
   senha e o acesso fica permanentemente bloqueado), `Curriculos`, `FormacoesAcademicas` e
   `ExperienciasProfissionais` mantêm só o que vira estatística (ex.: nível de formação, tempo de
   experiência), nunca nome de instituição de ensino ou de empresa. `ArquivosCurriculo`: o arquivo no
   Drive é apagado (é o único caso em que o Talentos apaga algo — LGPD, dado de quem não é
   funcionário — registrado na ADR-041) e a linha fica só com a marca de que existiu.
9. Auditoria: toda gravação registra `registrarAuditoria` com as colunas alteradas (nunca os
   valores), como em qualquer módulo. Leitura do currículo por RH/DP ou coordenador registra
   `acao: 'leitura'` (dado pessoal de quem não é funcionário).

### T2 — Cargos, fit cultural e aderência

| Tabela | O que guarda | Sigilo |
| --- | --- | --- |
| `Cargos` | nome (ex.: "Cuidador"), descrição, ativo | `interno` |
| `Caracteristicas` | nome da característica (catálogo livre, cadastrado pelo RH; ex.: "Empatia") | `interno` |
| `CaracteristicasCargo` | cargo_id, característica_id, nível esperado (1 a 5) | `interno` |
| `PerguntasFit` | característica_id, texto da pergunta, escala (concordância 1 a 5) | `interno` |
| `RespostasFit` | candidatura_id, pergunta_id, resposta (1 a 5), respondido_em | `pessoal` (é resposta de quem não é funcionário) |

Regras de negócio:
10. Só quem tem `talentos.cargos.gerenciar` cadastra cargo, característica, nível esperado e
    pergunta; os demais recebem `ErroPermissao`.
11. Uma característica pode ser usada por mais de um cargo, com níveis esperados diferentes (ex.:
    "Paciência" nível 5 para Cuidador, nível 3 para outro cargo) — reaproveita a mesma pergunta.
12. Candidato responde o questionário de fit cultural **ao se candidatar** a uma vaga (ou ao
    banco de talentos), não antes — as perguntas são as do cargo da vaga. Resposta é obrigatória
    para a candidatura avançar da etapa "Questionário" (toda vaga, inclusive banco de talentos, tem
    essa etapa — regra 17).
13. **Cálculo da aderência** (por característica, não uma nota geral): média das respostas das
    perguntas daquela característica, comparada ao nível esperado do cargo — diferença de até 1 ponto
    = "alta", até 2 = "média", acima disso = "baixa". Nunca é mostrado como número ao RH, ao
    coordenador nem ao candidato — só a faixa, com o texto da regra 3.
14. Característica ou pergunta desativada **não é apagada** (regra do `CLAUDE.md`): fica `ativo =
    FALSE` e para de aparecer em questionário novo, mas candidaturas antigas mantêm a resposta e a
    aderência calculada na época.
15. Tela de aderência (RH, coordenador) registra `acao: 'leitura'` por ser dado de quem não é
    funcionário.

### T3 — Vagas, modelos de etapas e páginas do candidato

| Tabela | O que guarda | Sigilo |
| --- | --- | --- |
| `ModelosEtapas` | nome do modelo (ex.: "Triagem + entrevista"), ativo | `interno` |
| `EtapasDoModelo` | modelo_id, ordem, nome da etapa (do catálogo-base ou livre) | `interno` |
| `Vagas` | título, cargo_id, área/serviço (escopo do coordenador), tipo (`vaga` \| `banco_talentos`), modelo_etapas_id (vazio se `banco_talentos`), situação (aberta/encerrada), descrição, publicada_em | `interno` |
| `Candidaturas` | candidato_id, vaga_id, etapa_atual, situação (`em_andamento` \| `aprovado` \| `reprovado` \| `desistiu`), aderência (faixa calculada), criado_em | `pessoal` |
| `HistoricoEtapaCandidatura` | candidatura_id, etapa, entrou_em, saiu_em, quem moveu | `interno` |

Regras de negócio:
16. Catálogo-base de etapas (decisão 6): "Triagem de currículo", "Testes", "Dinâmica em grupo",
    "Entrevista com RH", "Entrevista com o gestor", "Proposta/admissão". Um modelo tem no máximo 6
    etapas (aviso na tela acima disso, como recomendação de mercado) e pode incluir etapas com nome
    livre, além das do catálogo.
17. Toda vaga — inclusive banco de talentos — tem a etapa **"Questionário"** como primeira etapa,
    fixa, fora do modelo escolhido (o modelo configura o que vem **depois** do questionário). Vaga
    `banco_talentos` não tem `modelo_etapas_id`: a única etapa é "Questionário"; ao responder, a
    candidatura já fica `em_andamento` sem mais fases, só a aderência calculada para consulta do
    RH quando abrir uma vaga de verdade.
18. Só quem tem `talentos.vagas.gerenciar` abre ou encerra vaga e escolhe o modelo de etapas. A
    área/serviço da vaga decide quem é "o coordenador da vaga" (mesmo escopo usado em Coordenação de
    serviço nos demais módulos).
19. Candidato só vê e se candidata a vagas com situação "aberta". Candidatura é única por
    candidato+vaga (não pode se candidatar duas vezes à mesma vaga).
20. Avançar a etapa (RH/DP em qualquer vaga; coordenador só nas da própria área) grava
    `HistoricoEtapaCandidatura` (fecha a etapa anterior com `saiu_em`, abre a nova com `entrou_em`) e
    audita. Voltar uma etapa é permitido (processo pode recuar), também com histórico.
21. Encerrar a vaga não apaga as candidaturas: fica histórico; candidaturas `em_andamento` numa vaga
    encerrada são marcadas `desistiu` com o motivo "Vaga encerrada".

### T4 — Agente de IA (preenchimento e leitura de currículo enviado)

Nova peça de infraestrutura: contrato `AgentePreenchimento` (mesmo padrão de `EnviadorDeEmail`:
interface + implementação externa + implementação em memória para demonstração e teste), chamando
um serviço de IA externo (texto e voz-para-texto). **O Arquiteto não escolhe nem configura o serviço
nem recebe credenciais** (regra 9 do `CLAUDE.md`) — isso é uma decisão de infraestrutura e custo,
para a Diretoria aprovar antes da construção desta entrega.

| Peça | O que faz | Sigilo |
| --- | --- | --- |
| `AgentePreenchimento` (contrato) | Recebe texto/áudio do candidato (ou o texto extraído de um arquivo) e devolve campos do currículo já organizados | — (contrato; não há aba nova) |

Regras de negócio:
22. O agente **só organiza** o que o candidato fala ou digita nos campos do formulário de currículo
    (decisão 2); nunca aparece na tela do questionário de fit cultural, nunca vê as respostas de fit
    nem a aderência de ninguém.
23. Candidato sempre revisa e confirma os campos preenchidos pelo agente antes de salvar — nada do
    agente grava direto no `Curriculos`/`FormacoesAcademicas`/`ExperienciasProfissionais`.
24. Upload de currículo pronto (PDF ou Word, já guardado desde T1): o agente lê o arquivo, extrai o
    texto e pré-preenche o formulário; se a leitura falhar ou vier incompleta, o formulário abre com
    o que foi lido e o resto fica em branco para o candidato completar (decisão 8) — nunca trava o
    cadastro.
25. Falha do serviço de IA (indisponível, erro): o formulário abre vazio, com aviso "Não conseguimos
    preencher automaticamente agora. Pode preencher à mão." — nunca impede o candidato de continuar
    sem o agente.
26. Nenhum dado de candidato é enviado ao serviço de IA além do necessário para esta organização de
    texto (sem CPF, sem endereço completo) — a confirmar a lista exata de campos na ADR de
    infraestrutura desta entrega, junto da escolha do serviço.

## Telas

1. **Cadastro e confirmação do candidato** (`/talentos/cadastro`, pública). Quem usa: alguém de fora
   querendo se candidatar. Caminho mais curto: nome, e-mail, senha, enviar — 1 tela, depois a
   confirmação por e-mail. Componentes: `Campo`, `BotaoEnviar`, `Aviso`. Estados: gravando, "Quase
   lá — confirme seu e-mail", erro de e-mail já cadastrado (com link para "Entrar" ou "Esqueci minha
   senha"). **Sem o leiaute do Elo institucional** (sem menu lateral nem casca de colaborador — é
   página pública própria, mais simples, mesma identidade visual e acessibilidade).
2. **Entrar do candidato** (`/talentos/entrar`): e-mail e senha, "Esqueci minha senha", link para
   cadastro. Erro: "E-mail ou senha incorretos" (nunca diz qual dos dois).
3. **Meu currículo** (`/talentos/curriculo`, candidato logado): formulário de dados pessoais,
   formação acadêmica e experiência profissional (listas que crescem, "Adicionar formação"/"Adicionar
   experiência"), com a opção "Já tenho um currículo pronto" (upload, T4) e o agente de IA (T4) como
   atalho para preencher por voz ou texto em vez de campo por campo. Estado vazio: "Comece pelo seu
   currículo — pode digitar, enviar um arquivo pronto ou pedir ajuda por voz" (as duas últimas
   aparecem só quando T4 estiver pronta).
4. **Vagas disponíveis** (`/talentos/vagas`, pública para visitante; "Candidatar-se" pede login):
   lista de vagas abertas (título, cargo, resumo), cartão "Banco de talentos" sempre disponível
   mesmo sem vaga aberta.
5. **Minhas candidaturas** (`/talentos/candidaturas`, candidato logado): lista das candidaturas com
   a fase atual de cada uma (`Etiqueta`), e a do banco de talentos quando houver.
6. **Questionário de fit cultural** (dentro do fluxo de candidatura): perguntas da característica do
   cargo da vaga, escala de concordância; candidato responde uma vez por candidatura.
7. **Administração › Cargos** (RH/DP, `talentos.cargos.gerenciar`): cadastro de cargo, suas
   características e nível esperado, e as perguntas do questionário ligadas a cada característica.
8. **Administração › Modelos de etapas** (RH/DP): cadastro de modelo, lista ordenada de etapas (do
   catálogo-base ou nome livre), aviso ao passar de 6 etapas.
9. **Vagas e candidatos** (RH/DP vê todas; coordenador vê só as da própria área):
   `TabelaDados` de candidatos por vaga com a fase atual e a aderência (faixa, com `Etiqueta`, nunca
   número) por característica; abrir um candidato mostra o currículo completo e o histórico de
   etapas; ação "Avançar etapa" / "Voltar etapa" com confirmação quando reprova ou encerra.
10. Melhoria sugerida (a Diretoria decide): um painel só do candidato com dica do que falta no
    currículo antes de se candidatar (ex.: "Adicione ao menos uma experiência profissional").

## Eventos

| Evento | Publica ou consome | Efeito |
| --- | --- | --- |
| `CandidaturaCriada` | Publica | Painel de indicadores conta candidaturas por vaga |
| `EtapaDaCandidaturaMudou` | Publica | Histórico e, no futuro, aviso por e-mail ao candidato (fica de fora nesta proposta) |
| `CandidatoAnonimizado` | Publica | Auditoria registra a anonimização pela rotina de retenção |

## Indicadores

| Código | Cálculo | Referência |
| --- | --- | --- |
| Candidaturas por vaga | Contagem de `Candidaturas` ativas por `vaga_id` | — |
| Tempo médio por etapa | Média de `saiu_em - entrada_em` em `HistoricoEtapaCandidatura`, por etapa | — |
| Distribuição de aderência | Contagem de candidaturas por faixa (alta/média/baixa), por cargo | — |

## Fica de fora (desta proposta)

- Login do candidato por celular (SMS ou WhatsApp) — vai para `docs/roadmap.md`.
- Aviso automático ao candidato por e-mail a cada mudança de etapa (o evento já existe para isso
  depois).
- Entrevista por vídeo, agenda de entrevistas e assinatura de proposta dentro do Elo.
- Escolha do serviço de IA e o custo por uso (decisão de infraestrutura, antes de construir T4).
- Painel do candidato com dicas de preenchimento (sugestão de melhoria, tela 10).
- Integração com o Cadastro Único: candidato aprovado e contratado vira `Pessoa`/colaborador por um
  processo manual (fora do Talentos), não automático.

## Frentes

`arquiteto` (esta especificação e a ADR-041), `regras-e-dados` (casos de uso, Autorizador para
RH/coordenador, rotina de retenção), `telas` (todas as telas, incluindo as públicas — mesma
identidade visual e acessibilidade, sem a casca institucional), `infraestrutura` (planilha nova
`talentos`, pasta de arquivos no Drive, e — só na T4 — o serviço externo de IA e seus Secrets).

## Entregas

Sub-issues de #296, nesta ordem:

1. **T1 · Conta do candidato, currículo e banco de talentos** — abas `Candidatos`, `TokensCandidato`,
   `Curriculos`, `FormacoesAcademicas`, `ExperienciasProfissionais`, `ArquivosCurriculo`; login
   público, confirmação de e-mail, rotina de retenção/anonimização; telas 1–3 (sem agente de IA).
2. **T2 · Cargos, fit cultural e aderência** — abas `Cargos`, `Caracteristicas`,
   `CaracteristicasCargo`, `PerguntasFit`, `RespostasFit`; tela 7 e o cálculo de aderência (sem vaga
   ainda — fica pronto para a T3 usar).
3. **T3 · Vagas, modelos de etapas e páginas do candidato** — abas `ModelosEtapas`, `EtapasDoModelo`,
   `Vagas`, `Candidaturas`, `HistoricoEtapaCandidatura`; telas 4–6, 8–9; permissões do coordenador
   por área/serviço.
4. **T4 · Agente de IA** — contrato `AgentePreenchimento`, preenchimento por voz/texto, leitura do
   currículo enviado (upload já existe desde T1); depende de decisão de infraestrutura sobre o
   serviço de IA antes de começar.

Cada entrega se confere sozinha na prévia, com dados fictícios.

## Critérios de pronto (gerais; cada entrega tem os próprios na sua sub-issue)

- [ ] Regras de negócio com testes, incluindo quem vê e quem altera cada tabela.
- [ ] Teste automático de que o candidato nunca lê nem grava currículo ou candidatura de outro
      candidato.
- [ ] Teste automático de isolamento entre instituições (herdado de ADR-012) também para as tabelas
      do Talentos.
- [ ] `npm run verificar` e `npm run build` verdes.
- [ ] Conferido pela Diretoria na prévia, com dados fictícios (sem nome, e-mail nem currículo real).

## Decisões tomadas sozinho (e o custo se estiverem erradas)

- **Senha com `scrypt` nativo do Node**, sem biblioteca nova (mesma lógica de
  `src/nucleo/credenciais/cifra.ts`). Custo se estiver errado: trocar a função de hash é uma mudança
  isolada, mas senhas já gravadas precisariam ser trocadas na próxima entrada (re-hash no login).
- **Candidato fora do `Autorizador`** (sem perfil/escopo), sempre dono só do próprio registro pela
  sessão. Custo se um dia precisar de outro tipo de acesso de candidato (ex.: um responsável
  acompanhando a candidatura de outra pessoa): é um modelo de acesso novo, não uma linha de permissão.
- **Coordenador identificado pela área/serviço da vaga**, reaproveitando o escopo já usado em
  Coordenação de serviço, em vez de um campo "responsável" novo na vaga. Custo se a Diretoria quiser
  um responsável nomeado por vaga, independente da área: precisa de um campo novo e de uma permissão
  com escopo diferente.
- **Etapa "Questionário" fixa, fora do modelo de etapas** (regra 17), para toda vaga (inclusive banco
  de talentos) sempre ter a aderência calculada antes de qualquer triagem humana. Custo se estiver
  errado: tirar a etapa fixa e deixar o RH incluir "Questionário" no próprio modelo é uma
  simplificação pequena.
- **Arquivo de currículo enviado é apagado de verdade na anonimização** (regra 8), única exceção à
  regra "nada é apagado" do Talentos, registrada na ADR-041 — é dado de quem não é funcionário, e um
  arquivo de currículo anonimizado perde o sentido de existir. Custo se estiver errado: perde-se o
  arquivo original; a linha de `ArquivosCurriculo` guarda que existiu, mas não o conteúdo.
- **Páginas do candidato fora da casca do Elo** (sem o menu institucional), mas com a mesma
  identidade visual. Custo se estiver errado: envolver com a casca de colaborador exigiria adaptar o
  menu para quem não tem perfil nenhum.
