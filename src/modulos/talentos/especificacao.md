# Especificação — Módulo Talentos

- Situação: T1 a T3 construídas (#297, #328, #330); T4 (agente de IA) construída na entrega #300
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
  candidaturas de alguém ficam só no banco da instituição em que ele se cadastrou. Candidatando-se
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

## Entidades (resumo por entrega)

O Talentos **nasce direto no banco Postgres** (decisão da Diretoria de 02/12/2026, ADR-042), sem passar
por planilha. As tabelas abaixo são o resumo do que cada entrega guarda; os nomes definitivos das
tabelas, os tipos, as chaves e o sigilo estão na seção **"Banco de dados"** (mais adiante), que vale
quando houver diferença. Os nomes em `PascalCase` desta seção são só os nomes de conversa.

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
| `AgentePreenchimento` (contrato) | Recebe texto/áudio do candidato (ou o texto extraído de um arquivo) e devolve campos do currículo já organizados | — (contrato; não há tabela nova) |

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

## Banco de dados (ADR-042; #320)

Exigência de `docs/especificacao-banco-de-dados.md`: cada app descreve o seu desenho de tabelas e a
Diretoria aprova **antes** da construção. Vale para as quatro entregas (T1 a T4).

### Onde mora e como fica separado

- **Schema `talentos`** no banco Postgres da instituição (um projeto no Neon por instituição, ADR-042).
  Migrações do módulo em `src/modulos/talentos/banco/` (`0001_candidatos.sql`, `0002_cargos.sql`,
  `0003_vagas.sql`: uma por entrega, T1 a T3; a T4 não cria tabela).
- **Separação do dado de candidato** (regra 5 do `CLAUDE.md`):
  1. schema próprio, **sem chave estrangeira para o Núcleo** (candidato não é `Pessoa`; nada liga
     `talentos.*` a `nucleo.pessoas`);
  2. o que serve para **entrar** (e-mail, senha, tokens) fica em tabelas separadas do que é
     **currículo**; telas e casos de uso de RH e coordenador **nunca leem** `senha_hash` nem
     `tokens_candidato` (teste: a leitura de RH devolve só colunas listadas, nunca `SELECT *`);
  3. o papel do banco da aplicação (`elo_app`) recebe `SELECT`, `INSERT` e `UPDATE` no schema, **nunca
     `DELETE`** (a migração faz `GRANT USAGE` e `ALTER DEFAULT PRIVILEGES`, como a `0001_base.sql`).
     O arquivo de currículo apagado na anonimização está no **Drive**, não no banco; o banco só recebe
     `UPDATE`. Assim "nada é apagado" é garantido pelo banco também para o Talentos.
- **Isolamento entre instituições**: cada instituição tem o próprio banco e o candidato entra pelo
  endereço da instituição (ADR-012), então o e-mail único vale "dentro da instituição" por desenho.
  Não existe coluna `instituicao` nas tabelas.
- Todas as tabelas têm as colunas de controle do Elo: `id` (texto, chave primária), `versao`,
  `ativo`, `criado_em/por`, `atualizado_em/por`, `ordem` (igual ao Núcleo, `0002_nucleo.sql`). Nas
  tabelas abaixo só aparecem as colunas próprias. Em `criado_por`/`atualizado_por` e na auditoria,
  o candidato aparece como `candidato:<id>` (RH e coordenador, pelo e-mail, como sempre).
- **Tipos**: `text`, `integer`, `boolean`, `date`, `timestamptz`; nenhum `jsonb` nesta especificação.
  `sigilo` de cada coluna pessoal ou sensível vai no comentário da coluna (`COMMENT ON COLUMN … 'sigilo: pessoal'`)
  **e** no metadado do código, como no Núcleo.
- Restrições (`NOT NULL`, `UNIQUE`, `CHECK`, chave estrangeira) só protegem integridade; **nenhuma
  regra mora no banco** (sem gatilho, sem função armazenada, sem RLS): permissão, aderência, retenção
  e fluxo de etapas ficam na camada de aplicação, com teste.

### T1 — tabelas de `0001_candidatos.sql`

| Tabela (nome de conversa) | Colunas próprias | Chaves e restrições | Sigilo |
| --- | --- | --- | --- |
| `talentos.candidatos` (Candidatos) | `nome text`; `email text`; `senha_hash text`; `confirmado boolean`; `ultima_atividade_em timestamptz`; `anonimizado_em timestamptz` | `email` único (sem diferenciar maiúscula e minúscula, só onde não for vazio); `email` e `senha_hash` podem ficar vazios **só** na anonimização | `email`, `senha_hash`: sensível; `nome`: pessoal |
| `talentos.tokens_candidato` (TokensCandidato) | `candidato_id`; `tipo`; `token_hash`; `expira_em timestamptz`; `usado_em timestamptz` | `candidato_id` → `candidatos.id`; `tipo` só `confirmacao_email` ou `redefinir_senha`; `token_hash` único | `token_hash`: sensível |
| `talentos.curriculos` (Curriculos) | `candidato_id`; `resumo`; `telefone`; `cidade` | `candidato_id` → `candidatos.id`, **único** (um currículo por candidato) | `telefone`, `cidade`: pessoal; `resumo`: pessoal |
| `talentos.formacoes` (FormacoesAcademicas) | `candidato_id`; `curso`; `instituicao_ensino`; `nivel`; `situacao`; `inicio date`; `fim date` | `candidato_id` → `candidatos.id`; `nivel` só fundamental, médio, técnico, graduação, pós-graduação; `situacao` só concluído, cursando, interrompido; `curso` e `instituicao_ensino` podem ficar vazios **só** na anonimização | `curso`, `instituicao_ensino`: pessoal; demais: interno |
| `talentos.experiencias` (ExperienciasProfissionais) | `candidato_id`; `empresa`; `cargo`; `atividades`; `inicio date`; `fim date` | `candidato_id` → `candidatos.id`; `empresa`, `cargo` e `atividades` podem ficar vazios **só** na anonimização | `empresa`, `cargo`, `atividades`: pessoal; datas: interno |
| `talentos.arquivos_curriculo` (ArquivosCurriculo) | `candidato_id`; `drive_id`; `nome_original`; `tipo`; `tamanho_bytes integer`; `enviado_em timestamptz`; `apagado_em timestamptz` | `candidato_id` → `candidatos.id`; `tipo` só `pdf`, `doc`, `docx`; `tamanho_bytes` até 5 MB; `drive_id` e `nome_original` ficam vazios depois de `apagado_em` | `drive_id`, `nome_original`: pessoal |

Mudanças em relação ao texto das regras de T1, para o banco funcionar:

- **`ultima_atividade_em`** (nova coluna): a regra 8 de retenção fala em "24 meses desde a última
  atividade (candidatura, resposta ou acesso)"; sem esta coluna a rotina teria de somar três tabelas.
  É atualizada no acesso e em cada gravação do próprio candidato.
- **Currículo só do candidato, pela sessão**: todo caso de uso do candidato filtra por
  `candidato_id = sessão.candidato_id` **dentro do mesmo comando** de leitura e de gravação (regra 5
  e o teste de "candidato nunca lê nem grava o de outro").
- **Anonimização (regra 8)**, em uma transação só: `candidatos` → `nome = 'Candidato anônimo'`,
  `email` e `senha_hash` vazios, `confirmado = false`, `anonimizado_em` preenchido; `tokens_candidato`
  → todos marcados usados; `curriculos` → `resumo`, `telefone` e `cidade` vazios;
  `formacoes` → `curso` e `instituicao_ensino` vazios (ficam `nivel`, `situacao` e datas);
  `experiencias` → `empresa`, `cargo` e `atividades` vazios (ficam as datas, para tempo de
  experiência); `arquivos_curriculo` → o arquivo é apagado do Drive **antes**, depois a linha recebe
  `apagado_em` e perde `drive_id` e `nome_original`. Se o Drive falhar, nada do banco muda e a rotina
  tenta de novo (nunca fica "anonimizado no banco e arquivo no Drive"). Cada candidato é uma
  transação; um que falha não impede os outros. Conta anonimizada nunca mais entra (sem e-mail nem hash).

### T2 — tabelas de `0002_cargos.sql`

| Tabela | Colunas próprias | Chaves e restrições | Sigilo |
| --- | --- | --- | --- |
| `talentos.cargos` (Cargos) | `nome`; `descricao` | `nome` único | — |
| `talentos.caracteristicas` (Caracteristicas) | `nome` | `nome` único | — |
| `talentos.caracteristicas_cargo` (CaracteristicasCargo) | `cargo_id`; `caracteristica_id`; `nivel_esperado integer` | chaves estrangeiras para `cargos` e `caracteristicas`; `nivel_esperado` entre 1 e 5; único por (cargo, característica) | — |
| `talentos.perguntas_fit` (PerguntasFit) | `caracteristica_id`; `texto`; `escala_max integer` | `caracteristica_id` → `caracteristicas.id`; `escala_max` fixo em 5 (concordância de 1 a 5) | — |

**Ordem das migrações: `respostas_fit` não está nesta tabela.** Ela depende de
`candidaturas` (T3), e T2 vem antes. Para não haver tabela sem dono: **`respostas_fit` e
`candidaturas_aderencia` (abaixo) são criadas na migração da T3** (`0003_vagas.sql`), não na da T2. A
T2 entrega cargo, característica, nível e pergunta, e o **cálculo de aderência** como função pura da
camada de aplicação, testada com respostas em memória; o que grava a resposta chega com a T3.
(Sub-issue #298 lista `RespostasFit` na T2: passa a ser entregue na T3. O texto da seção "Entregas"
foi ajustado.)

Regra 14 (característica e pergunta desativadas) = `ativo = false` das colunas de controle; o
questionário novo lê só as ativas. A aderência de candidatura antiga **não é recalculada**: fica
guardada em `candidaturas_aderencia` (T3).

### T3 — tabelas de `0003_vagas.sql`

| Tabela | Colunas próprias | Chaves e restrições | Sigilo |
| --- | --- | --- | --- |
| `talentos.modelos_etapas` (ModelosEtapas) | `nome` | `nome` único | — |
| `talentos.etapas_do_modelo` (EtapasDoModelo) | `modelo_id`; `posicao integer`; `nome` | `modelo_id` → `modelos_etapas.id`; `posicao` entre 1 e 6; único por (modelo, posição) | — |
| `talentos.vagas` (Vagas) | `titulo`; `cargo_id`; `area`; `servico`; `tipo`; `modelo_etapas_id`; `situacao`; `descricao`; `publicada_em timestamptz`; `encerrada_em timestamptz` | `cargo_id` → `cargos.id`; `modelo_etapas_id` → `modelos_etapas.id`; `area` e `servico` guardam o **código** do Núcleo, **sem chave estrangeira** (mesma decisão do Núcleo, para não ligar schemas); `tipo` só `vaga` ou `banco_talentos`; `situacao` só `aberta` ou `encerrada`; `banco_talentos` ⇒ `modelo_etapas_id` vazio, e `vaga` ⇒ preenchido | — |
| `talentos.candidaturas` (Candidaturas) | `candidato_id`; `vaga_id`; `etapa_ordem integer`; `etapa_nome`; `situacao` | `candidato_id` → `candidatos.id`; `vaga_id` → `vagas.id`; **único** por (candidato, vaga); `situacao` só `em_andamento`, `aprovado`, `reprovado`, `desistiu`; `etapa_ordem` 0 = "Questionário" | `situacao`, `etapa_nome`: pessoal |
| `talentos.historico_etapa_candidatura` (HistoricoEtapaCandidatura) | `candidatura_id`; `etapa_ordem`; `etapa_nome`; `entrou_em timestamptz`; `saiu_em timestamptz`; `movido_por`; `motivo` | `candidatura_id` → `candidaturas.id`; só inclusão de linha nova, com `UPDATE` apenas de `saiu_em` da etapa aberta | `motivo`: pessoal |
| `talentos.respostas_fit` (RespostasFit) | `candidatura_id`; `pergunta_id`; `resposta integer`; `respondido_em timestamptz` | `pergunta_id` → `perguntas_fit.id`; `candidatura_id` → `candidaturas.id`; `resposta` entre 1 e 5; único por (candidatura, pergunta) | `resposta`: pessoal |
| `talentos.candidaturas_aderencia` | `candidatura_id`; `caracteristica_id`; `faixa`; `calculada_em timestamptz` | `candidatura_id` → `candidaturas.id`; `caracteristica_id` → `caracteristicas.id`; `faixa` só `alta`, `media`, `baixa`; único por (candidatura, característica) | `faixa`: pessoal |

Pontos de desenho:

- **Aderência guardada por característica, na hora**: quando a última resposta do questionário é
  gravada, a camada de aplicação calcula (regra 13) e grava uma linha por característica em
  `candidaturas_aderencia`. É isso que garante "candidaturas antigas mantêm a aderência da época"
  (regra 14) mesmo se o RH mudar o nível esperado do cargo depois. Faixa nunca vira número em nenhuma
  coluna (decisão 3 da Diretoria): o banco **não tem coluna numérica de aderência**. A média usada no
  cálculo não é gravada.
- **A etapa é guardada como nome e posição, não só como chave**: a candidatura (e o histórico) guarda
  `etapa_ordem` e `etapa_nome` como estavam na época. Assim o histórico não muda se o RH renomear ou
  reordenar etapas de um modelo depois. Para não deixar candidatura em andamento sem sentido, **modelo
  de etapas usado por vaga aberta não tem suas etapas alteradas** (a tela oferece "Copiar para um
  modelo novo").
- **"Questionário" (etapa 0) fixa** não existe em `etapas_do_modelo`; é uma constante da aplicação
  (regra 17). `posicao` do modelo começa em 1, logo `etapa_ordem` = `posicao`.
- Encerrar vaga (regra 21) = `UPDATE` de `vagas.situacao`/`encerrada_em` e das candidaturas
  `em_andamento` para `desistiu` (motivo "Vaga encerrada" no histórico), tudo na mesma transação.
- Candidatura única por candidato e vaga é garantida pela restrição do banco **e** pela mensagem
  amigável da aplicação; corrida de dois cliques vira o erro de conflito de sempre.

### T4

Sem tabela nova. O `AgentePreenchimento` não grava nada: devolve campos que o candidato revisa e que só
então gravam em `curriculos`, `formacoes` e `experiencias` pelos casos de uso da T1.

### Quem lê e quem grava (por tabela)

| Tabela | Candidato (pela sessão) | RH/DP (`talentos.*`, global) | Coordenador da vaga (escopo área/serviço) | Rotina de retenção | Auditoria |
| --- | --- | --- | --- | --- | --- |
| `candidatos` | lê e grava só a própria linha (nunca `senha_hash` na leitura) | lê `nome` e `email` do candidato de candidaturas que vê; **não grava** | lê `nome` das candidaturas da própria vaga; não grava | `UPDATE` (anonimiza) | Gravação: colunas alteradas. Leitura por RH/coordenador: `acao: 'leitura'` |
| `tokens_candidato` | só pelo fluxo de confirmar/redefinir (sem ler o `token_hash` na tela) | nunca | nunca | `UPDATE` | Gravação, sem valores |
| `curriculos`, `formacoes`, `experiencias`, `arquivos_curriculo` | lê e grava só os próprios | lê os de candidatos que vê (`talentos.candidaturas.ver_todas`) | lê os de candidatos **da própria vaga** | `UPDATE` (anonimiza) | Leitura por RH/coordenador: `acao: 'leitura'` |
| `cargos`, `caracteristicas`, `caracteristicas_cargo`, `perguntas_fit` | lê as perguntas das vagas abertas (só `texto` e a ordem; **nunca** `nivel_esperado`) | lê e grava (`talentos.cargos.gerenciar`) | lê cargo da vaga e níveis esperados; não grava | — | Gravação |
| `modelos_etapas`, `etapas_do_modelo` | — | lê e grava (`talentos.modelos_etapas.gerenciar`) | lê o modelo da própria vaga | — | Gravação |
| `vagas` | lê vagas `aberta` (e `banco_talentos`) | lê e grava (`talentos.vagas.gerenciar`) | lê as da própria área; não grava | — | Gravação |
| `candidaturas`, `historico_etapa_candidatura` | lê e cria as próprias; **não** move etapa | lê todas; avança e volta (`talentos.candidaturas.avancar`) | lê e avança só as da própria vaga | — | Gravação; leitura por RH/coordenador: `leitura` |
| `respostas_fit` | grava as próprias, uma vez; **não relê** depois de enviar | lê (auditado) | lê as da própria vaga (auditado) | — | Idem |
| `candidaturas_aderencia` | **não lê** (decisão: candidato não vê a própria aderência) | lê (auditado) | lê as da própria vaga (auditado) | — | Idem |

Candidato **não passa pelo `Autorizador`** (ADR-041). Os casos de uso do candidato ficam em arquivos
separados dos de RH/coordenador (por exemplo `aplicacao/candidato.ts` e `aplicacao/gestao.ts`), e cada
função confere o `tipo` da sessão (`candidato` ou `colaborador`) logo na primeira linha.

### Dados fictícios e testes

- A demonstração (PGlite, com as mesmas migrações) traz dados **fictícios e sem nome real**: candidatos
  "Candidato 1", "Candidato 2"…, e-mails `candidato1@exemplo.invalid`, cargos como "Cargo de exemplo".
- Testes, cada um por regra: aplicar as três migrações num banco vazio e conferir o esquema; o
  papel `elo_app` tentando `DELETE` nas tabelas do Talentos **falha**; duas gravações do mesmo
  currículo com a mesma versão (só uma vale); e-mail repetido na mesma instituição recusado e igual em
  outra instituição aceito (bancos de teste diferentes); candidato A nunca lê nem grava dado de B;
  RH sem permissão recebe `ErroPermissao`; coordenador de outra área não vê a candidatura; **RH nunca
  recebe `senha_hash` nem token**; faixa nunca sai como número; anonimização deixa só o que a regra 8
  lista e é repetível; falha do Drive na anonimização não altera o banco; sessão `colaborador` não
  entra em caso de uso de candidato e vice-versa; todo comentário de coluna `sigilo` bate com o
  metadado do código.

### Quando a construção pode começar

Hoje o código só aplica migrações do Núcleo e da rede (`src/nucleo/banco/migracoes.ts`); **não existe**
o caminho de migração por módulo. Para não haver dois jeitos de criar tabela de app:

1. **A T1 só começa depois que a entrega 4 da migração (Conhecimento, #303) entrar na `main`**, porque é
   ela que traz as migrações por módulo (`src/modulos/<id>/banco/`), o `GRANT` do schema e o registro
   das migrações do módulo. O Talentos usa esse caminho como ele ficou, sem criar o próprio.
2. Se a entrega 4 mudar a forma de migrar (pasta, nome de arquivo, registro), **este desenho de
   tabelas continua valendo**; só o lugar dos arquivos `.sql` acompanha o que a entrega 4 fizer.
3. T2, T3 e T4 seguem a ordem já definida (T1 → T2 → T3 → T4). A T4 ainda depende da decisão do
   serviço de IA.
4. **Quem não tem banco criado ainda** (instituição ainda nas planilhas, até a entrega 3 ser usada de
   verdade): o Talentos **só aparece para instituição com banco criado**. Sem banco, o app não
   entra no menu e a página pública mostra "Esta página ainda não está disponível." Não há versão do
   Talentos em planilha.
5. Remoção do que não vale mais: **nada de `Instituicao.planilhas.talentos`, nem `definirTabela`, nem
   "Preparar estrutura"** para o Talentos. O Drive continua só para o arquivo do currículo
   (`ArmazenamentoPastas`).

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
identidade visual e acessibilidade, sem a casca institucional), `infraestrutura` (schema novo
`talentos` no banco da instituição, migrações do módulo, pasta de arquivos no Drive, e — só na T4 — o serviço externo de IA e seus Secrets).

## Entregas

Sub-issues de #296, nesta ordem:

1. **T1 · Conta do candidato, currículo e banco de talentos** — tabelas `Candidatos`, `TokensCandidato`,
   `Curriculos`, `FormacoesAcademicas`, `ExperienciasProfissionais`, `ArquivosCurriculo`; login
   público, confirmação de e-mail, rotina de retenção/anonimização; telas 1–3 (sem agente de IA).
2. **T2 · Cargos, fit cultural e aderência** — tabelas `Cargos`, `Caracteristicas`,
   `CaracteristicasCargo`, `PerguntasFit` (`RespostasFit` e a gravação da aderência passam para a T3,
   seção "Banco de dados"); tela 7 e o cálculo de aderência (sem vaga
   ainda — fica pronto para a T3 usar).
3. **T3 · Vagas, modelos de etapas e páginas do candidato** — tabelas `ModelosEtapas`, `EtapasDoModelo`,
   `Vagas`, `Candidaturas`, `HistoricoEtapaCandidatura`; telas 4–6, 8–9; permissões do coordenador
   por área/serviço.
4. **T4 · Agente de IA** — contrato `AgentePreenchimento`, preenchimento por voz/texto, leitura do
   currículo enviado (upload já existe desde T1); depende de decisão de infraestrutura sobre o
   serviço de IA antes de começar.

Cada entrega se confere sozinha na prévia, com dados fictícios.

## Critérios de pronto (gerais; cada entrega tem os próprios na sua sub-issue)

- [ ] Tabelas e migrações do Talentos exatamente como a seção "Banco de dados"; só começa depois da entrega 4 da #303.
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
- **Seção "Banco de dados" (#320)**: schema `talentos` no banco da instituição, sem chave estrangeira
  para o Núcleo e com `area`/`servico` da vaga guardando o código (mesma escolha do Núcleo). Custo se
  estiver errado: ligar ao Núcleo exige migração nova e atenção ao isolamento.
- **Candidato não vê a própria aderência nem relê as respostas do questionário** depois de enviar.
  Custo se estiver errado: uma tela a mais e uma permissão de leitura do candidato, sem mudar tabela.
- **`ultima_atividade_em` em `candidatos`** e **aderência gravada por característica no momento da
  resposta** (`candidaturas_aderencia`), em vez de recalcular. Custo: se a Diretoria quiser recalcular
  quando o RH mudar o nível esperado do cargo, é uma regra nova e uma migração.
- **`RespostasFit` passa da T2 para a T3** (depende de `candidaturas`). Custo: a T2 entrega só o
  cadastro de cargo e o cálculo, sem gravar resposta; a sub-issue #298 foi ajustada no texto.
- **Modelo de etapas de vaga aberta não muda** (só copiar para um modelo novo). Custo: o RH que
  errar uma etapa precisa criar outro modelo, mas o histórico das candidaturas nunca muda sozinho.
- **Talentos só para instituição com banco criado** (não há versão em planilha). Custo: a primeira
  instituição só usa o Talentos depois da entrega 3 da #303 estar em uso.
- **T1 só depois da entrega 4 da #303.** Custo: o Talentos espera; a alternativa seria criar um
  segundo jeito de migrar, que depois teria de ser desfeito.

## Registro da construção da T3 (#299)

Decisões tomadas durante a construção, onde a especificação deixava margem (a Diretoria pode rever):

- **Banco de talentos = vaga do tipo `banco_talentos`, aberta pelo RH**, com cargo (é dele que saem as perguntas e a aderência) e sem modelo. A página de vagas mostra "Nenhum banco de talentos aberto agora" quando não há. Custo se estiver errado: se a Diretoria quiser o banco sempre aberto sem ação do RH, a aplicação passa a criar a vaga do banco na primeira candidatura (mudança pequena).
- **Máximo de 6 etapas é regra, não só aviso** (o banco já recusa `posicao` fora de 1 a 6; a aplicação mostra a mensagem).
- **Posição de etapa única só entre as ativas** (índice parcial): a etapa retirada fica guardada e libera a posição.
- **"Aprovar" e "Não seguir com a candidatura"** encerram a candidatura (`aprovado` / `reprovado`); só depois do questionário. Candidatura ao banco de talentos não tem fases.
- **Coordenador** só avança dentro da própria área ou serviço; "ver todas" sem "avançar" só lê.
- **E-mail do candidato** só aparece para quem tem `ver_todas` (RH e Diretoria); a coordenação vê o nome e o currículo.

## Registro da construção da T4 (#300)

Decisões da Diretoria (07/12/2026, issue #300): serviço de IA de texto da Anthropic (Claude), voz pelo reconhecimento
do próprio navegador, 10 usos por candidato por dia. Detalhes técnicos e privacidade: ADR-044. A chave é
`ANTHROPIC_API_KEY` (Netlify); sem ela o agente fica desligado.

Decisões tomadas durante a construção (a Diretoria pode rever):

- **Currículo enviado para leitura não é guardado**: é lido na hora e descartado (o envio ao Drive da T1 segue separado). Custo se estiver errado: guardar o arquivo é um passo a mais no mesmo caso de uso.
- **Word antigo (`.doc`) não é lido** (sem biblioteca para isso); `.docx` e PDF são. O candidato é orientado a salvar em outro formato ou preencher à mão. Custo: adicionar leitura de `.doc` exige uma biblioteca nova.
- **O agente só preenche campo vazio** e destaca o que preencheu; nunca troca o que a pessoa já escreveu.
- **Limite diário contado na auditoria**, sem tabela nova; o dia é o de Brasília. O uso conta mesmo se o serviço falhar.
- **Modelo padrão `claude-haiku-5-5`** (mais barato); `ANTHROPIC_MODELO` troca sem mexer no código.

## Divulgação pública do Talentos (#380, especificado em 16/12/2026, ADR-051)

### Objetivo e para quem

Dar ao `/talentos` uma porta de entrada de divulgação, em vez do redirecionamento de hoje: frases
afirmativas sobre se candidatar, apresentação da instituição (missão e carrossel de imagens), prévia
das vagas e o caminho claro para criar conta ou entrar. Para quem chega de fora (rede social,
indicação), para quem já é candidato e para a instituição, que ganha uma vitrine.

### Decisões da Diretoria (da issue #380)

1. Missão e imagens são editáveis pela instituição, numa tela em Administração.
2. Sem URL nova: o endereço é o domínio que a instituição já usa no Elo, mais `/talentos`.
3. **Todos veem a divulgação primeiro**, inclusive quem já tem conta (muda o redirecionamento de hoje).
   A pessoa logada vê a página e um botão para ir ao currículo ou às candidaturas.
4. Vagas: prévia na divulgação e link "Ver todas as vagas" para `/talentos/vagas` (que continua).
5. O conteúdo fica só dentro do Talentos; não vira "perfil público da instituição" no Núcleo.
6. Frases afirmativas só na divulgação; cadastro, entrar e confirmação continuam como hoje.

### Usuários e permissões

- **Visitante e candidato logado:** veem a divulgação (sem login, sem `Autorizador`, como o resto da
  porta do candidato). Nenhum dado de candidato aparece nela.
- **Quem edita:** nova permissão `talentos.divulgacao.gerenciar`, para `departamento_pessoal` e
  `diretoria` (mesmos perfis que gerenciam cargos). Seguindo o ADR-049, o perfil continua editável na
  tela de Acessos; a permissão entra nos dados iniciais.
- Nenhuma mudança no Núcleo: a permissão é do módulo, igual às de `talentos.*`.

### Entidades (banco, schema `talentos`; migração nova, próximo número livre na construção)

Declaradas com `definirTabela` (só para o armazenamento do banco, como o resto do módulo); ver regra 5
do `CLAUDE.md`. Nenhuma coluna é dado pessoal; `sigilo` vazio.

| Tabela | Colunas além das padrão (`id`, `versao`, `ativo`, auditoria, `ordem`) |
| --- | --- |
| `divulgacao` (no máximo uma linha ativa) | `titulo` (texto, opcional), `missao` (texto, até 1.500 caracteres), `processo_seletivo` (texto, até 1.500 caracteres) |
| `divulgacao_imagens` | `arquivo_id` (código do Drive, nunca vai ao navegador), `nome_original`, `tipo` (JPEG, PNG ou WebP), `tamanho`, `texto_alternativo` (obrigatório, até 200 caracteres), `posicao` (inteiro 1 a 6), `enviado_em` |

- Única linha: índice único parcial em `divulgacao` que impede duas ativas. Posição de imagem ativa
  única por `posicao`, como em `etapas_do_modelo`. Só integridade no SQL; regra na aplicação.
- Imagens: máximo 6 ativas; JPEG, PNG ou WebP; até 2 MB cada. Arquivo guardado no Drive pelo mesmo
  `ArmazenamentoArquivos` do currículo (envio direto do navegador ao Drive), em pasta própria.

### Regras de negócio (cada uma com teste)

1. A página `/talentos` **nunca redireciona**: mostra a divulgação a todos. Se o Talentos não está
   disponível para a instituição, continua `Indisponivel`.
2. Visitante vê "Criar minha conta" (principal) e "Entrar"; candidato logado vê "Ir para meu
   currículo" (principal) e "Minhas candidaturas", e a barra do candidato no topo; nenhum dos dois
   vê o outro conjunto.
3. A prévia mostra até 3 vagas **abertas e ativas do tipo `vaga`** (banco de talentos não entra),
   as mais recentes pela data de publicação (mesma lista e ordem de `vagasAbertas`). Cada uma mostra
   título, cargo e o começo da descrição (até 140 caracteres), sem botão de candidatar: o clique leva
   a `/talentos/vagas`. Sem vaga aberta, a seção mostra o convite ao banco de talentos (regra 4).
4. O convite do banco de talentos aparece sempre (com ou sem vaga), levando a `/talentos/vagas`.
5. Seções sem conteúdo cadastrado **somem** da página (visitante não vê buraco): sem missão, não há
   "Quem somos"; sem imagem ativa, não há carrossel; sem texto do processo seletivo, vale o texto
   padrão da regra 6.
6. As frases afirmativas e o texto padrão do processo seletivo são fixos no código, sem nome de
   instituição (decisão sozinho, ver abaixo). Só a missão, o título e o texto do processo seletivo são
   editáveis.
7. Só quem tem `talentos.divulgacao.gerenciar` abre a tela de edição e grava; todo o resto recebe "sem
   permissão". Gravar usa `atualizar` com a versão lida (conflito de edição responde pedindo para
   reabrir) e `registrarAuditoria` com as colunas alteradas, nunca o texto.
8. Texto editável é mostrado como texto simples (quebras de linha viram parágrafos); nunca como HTML.
9. Imagem: tipo fora de JPEG/PNG/WebP, acima de 2 MB, sem texto alternativo ou a sétima imagem
   ativa são recusados com mensagem em português. O tipo é conferido no servidor ao registrar (como em
   `registrarArquivoEnviado`), não só pelo navegador.
10. Retirar imagem marca `ativo = FALSE` e abre espaço de posição; trocar a ordem regrava as posições
    (versão lida). Nada é apagado do Drive.
11. Rota pública `/talentos/imagem/<id>` (ADR-051): entrega só linha ativa, com cabeçalho de tipo
    conferido; id inexistente, retirado ou de outra instituição responde "não encontrada". Teste de
    isolamento entre instituições (ADR-012) também aqui.
12. A página pública não lê nenhuma tabela de candidato; teste confere que visitante não consegue,
    por essa rota, nada além de divulgação, vagas abertas e imagens ativas.

### Telas

**1. Divulgação (`/talentos`, pública).**

- Quem usa e o que quer: quem recebeu o link quer entender se vale a pena se candidatar e como; o
  caminho mais curto até a conta é **1 clique** ("Criar minha conta") a partir do topo; o que não
  sai da tela: nada se perde, é só leitura.
- **Primeira dobra:** nome da instituição (`MarcaElo`), o título (padrão "Venha trabalhar com a gente"),
  uma frase afirmativa curta, e a ação principal "Criar minha conta" com "Entrar" ao lado (logado:
  "Ir para meu currículo"). Depois, em ordem: frases afirmativas e processo seletivo; "Quem somos"
  (missão) com o carrossel; "Vagas em destaque"; "Como se candidatar" em 3 passos (criar conta e
  confirmar o e-mail, preencher o currículo, escolher a vaga ou entrar no banco de talentos), com
  o botão principal repetido ao final.
- Frases padrão (decisão sozinho; ajustáveis na construção com a Diretoria): "Você pode se candidatar,
  mesmo sem vaga aberta: o banco de talentos guarda o seu currículo." / "O processo seletivo é
  transparente: você acompanha cada etapa em Minhas candidaturas." / "Seus dados ficam guardados com
  cuidado e só a equipe de seleção os vê." Texto padrão do processo seletivo: "Você preenche o
  currículo, responde um questionário curto e acompanha cada etapa pelo Elo."
- **Componentes de `src/ui/`:** `Botao`, `Etiqueta`, `EstadoVazio`, `Aviso`, `MarcaElo`;
  `BarraDoCandidato` e `Moldura` do módulo (a `Moldura` hoje limita a largura a `max-w-2xl`: a
  divulgação usa o cabeçalho dela e um corpo mais largo próprio). **Peça que falta:** `Carrossel`.
  Fica **dentro do módulo** (`src/modulos/talentos/telas/carrossel.tsx`), sem mexer no Núcleo; se
  outro app precisar, sobe para `src/ui/` em outra proposta.
- **Carrossel acessível:** não troca sozinho; botões "Imagem anterior" e "Próxima imagem" (44 px) e
  indicador "Imagem 2 de 5" (texto); setas do teclado funcionam com o foco no carrossel; cada imagem com
  o texto alternativo cadastrado; com "menos movimento", sem deslize. Com uma só imagem, sem botões.
  Imagem tem proporção fixa para a página não pular ao carregar.
- **Estados:** sem vaga aberta: `EstadoVazio` "Nenhuma vaga aberta agora" + "Entre no banco de talentos
  para ser lembrado quando surgir uma"; sem conteúdo editável: seções somem (regra 5); Talentos
  indisponível: tela atual de `Indisponivel`; erro ao ler vagas: a divulgação aparece sem a seção de
  vagas e com `Aviso` "Não foi possível mostrar as vagas agora. Tente de novo em instantes." (a página
  nunca falha inteira por causa disso).
- **Celular e teclado:** uma coluna; botões principais em largura total; ordem de foco = ordem visual
  (topo, ação principal, seções, carrossel, vagas, rodapé); "pular para o conteúdo" no começo.

**2. Administração › Divulgação do Talentos (`/admin/divulgacao`, `talentos.divulgacao.gerenciar`).**

- Quem usa e o que quer: RH/DP ou Diretoria atualizando a vitrine; caminho mais curto: abrir, editar o
  texto, "Salvar divulgação" (2 cliques); imagem: "Adicionar imagem" abre `Janela` com arquivo + texto
  alternativo.
- Primeira dobra: formulário com `Campo` para título (dica: "Aparece no alto da página. Deixe em branco
  para usar o padrão"), missão (dica: "Conte em poucas linhas o que a instituição faz. Até 1.500
  caracteres") e texto do processo seletivo; ação principal "Salvar divulgação" (`BotaoEnviar`, "Salvando…").
  Abaixo, "Imagens do carrossel" (até 6) com miniatura, texto alternativo e "Subir"/"Descer"/"Retirar".
  Link "Ver a página pública" (abre `/talentos`).
- Aviso antes do envio: "Imagens do carrossel são públicas: qualquer pessoa na internet pode vê-las.
  Use só imagens que a instituição pode divulgar, e pessoas só com autorização de uso de imagem."
- Estados: sem imagem: `EstadoVazio` "Nenhuma imagem ainda" + "Adicionar imagem"; gravou: `?ok=` "Divulgação
  salva"; erro (tipo, tamanho, sem texto alternativo, 7ª imagem, versão antiga): `Aviso` com o que fazer,
  **sem apagar o que foi digitado**; sem permissão: o item não aparece no menu e a rota responde "sem
  permissão". Envio de arquivo indisponível na instituição: a mesma mensagem do currículo.
- **Ação sem volta:** "Retirar" usa `FormularioConfirmado`: "A imagem some da página pública na hora. O
  arquivo continua guardado e você pode enviar de novo."
- Menu: item "Divulgação do Talentos" em Administração, grupo "Gestão de pessoas" (`src/plataforma/navegacao.ts`,
  proposta #382), com ícone próprio, diferente dos demais itens do grupo.
- Ao lado de "Ver a página pública", botão "Compartilhar": no celular abre o compartilhar do aparelho;
  sem esse recurso, copia o endereço e mostra "Link copiado".

**3. Ajuda.** Entram na Ajuda (`src/app/(elo)/ajuda/`) o passo a passo da edição (só para quem tem a
permissão) e, para o candidato, uma nota na ajuda do Talentos de que a página inicial mudou.

**4. Melhorias de experiência (sugestões, a Diretoria decide):** (a) a Diretoria escolher quais vagas
ficam "em destaque", em vez das 3 mais recentes (marca na vaga); (b) um botão de "compartilhar" o link
da divulgação; (c) pré-visualizar a página antes de salvar.

### Indicador (sugestão da issue)

Não entra rastreamento de visita (nenhum cookie nem contador novo, sem dado pessoal): é decisão para
manter a página sem aviso de cookies. O acompanhamento é **cadastros concluídos por mês**
(`candidatos.criado_em`, que já existe), comparando os meses antes e depois da publicação. Isso não
isola quem passou pela divulgação; se a Diretoria quiser a taxa exata, é proposta própria (exige
contar visitas, com decisão de privacidade e ADR). Nesta entrega **não se constrói painel**.

### Fica de fora

- Perfil público da instituição no Núcleo (decisão 5); URL por nome de entidade; trabalho de Rede.
- Escolha manual de vaga em destaque, painel de cadastros, contagem de visitas (sugestões acima).
- Edição das frases afirmativas; textos novos nas telas de cadastro, entrar e confirmação (decisão 6).
- Vídeo no carrossel; imagem de outro lugar que não o Drive da instituição; CDN.
- Mudança de comportamento do link "Voltar" entre as telas do Talentos (não pedido).

### Frentes

`regras-e-dados` (tabelas, migração, casos de uso, permissão, rota de imagem), `telas` (divulgação,
administração, carrossel, Ajuda) e `infraestrutura` (pasta de imagens no Drive; nada de Secret novo).

### Entregas

Sem sub-issues; dois PRs de entrega na própria #380:

1. **(1 de 2) Cadastro da divulgação:** migração, tabelas, permissão (dados iniciais), casos de uso,
   rota `/talentos/imagem/<id>`, tela `/admin/divulgacao`, item de menu, Ajuda da edição e testes
   (regras 7 a 12). A página `/talentos` ainda redireciona.
2. **(2 de 2) Página pública:** `/talentos` vira a divulgação, `Carrossel`, prévia de vagas, regras 1 a
   6, Ajuda do candidato e testes. Fecha a #380.

### Critérios de pronto (conferência na prévia, com dados fictícios)

- [ ] Em Administração › Divulgação do Talentos, salvar missão e título; adicionar 2 imagens fictícias
      com texto alternativo; retirar uma e ver a confirmação.
- [ ] Em janela anônima, `/talentos` mostra a divulgação (não redireciona), com "Criar minha conta" e
      "Entrar"; o carrossel muda só com os botões e as setas.
- [ ] Logado como candidato de demonstração, `/talentos` mostra a mesma página com "Ir para meu
      currículo".
- [ ] "Ver todas as vagas" e o clique numa vaga levam a `/talentos/vagas`; sem vaga aberta aparece o
      convite ao banco de talentos.
- [ ] Imagem retirada deixa de abrir em `/talentos/imagem/<id>`.
- [ ] "Divulgação do Talentos" aparece no grupo "Gestão de pessoas", com ícone próprio; "Compartilhar"
      copia o link (ou abre o compartilhar no celular).
- [ ] Celular, teclado, tema claro e escuro conferidos; `npm run verificar` e `npm run build` verdes.

### Decisões tomadas sozinho (e o custo se estiverem erradas)

- **Frases afirmativas e texto padrão do processo seletivo fixos no código.** Custo: mudar o texto
  exige uma entrega; editável exigiria mais uma coluna e campo (baixo).
- **Vagas em destaque = as 3 mais recentes, só vagas (não banco).** Custo: se a Diretoria quiser
  escolher, é uma coluna `destaque` na vaga e um campo na tela de vagas.
- **Sem rastreio de visitas.** Custo: não há taxa exata de conversão da página; só a tendência de
  cadastros por mês.
- **Imagens públicas pela rota do Elo, com exceção registrada na ADR-051.** Custo: se a Diretoria não
  aceitar nenhuma exceção ao ADR-014, o carrossel precisa de imagens fixas no código (sem edição pela
  instituição), contrariando a decisão 1.
- **Até 6 imagens, 2 MB, JPEG/PNG/WebP, texto alternativo obrigatório.** Custo: limites mudam com uma
  constante; texto alternativo obrigatório é um passo a mais na tela, por acessibilidade.
- **Carrossel sem troca automática.** Custo: menos "movimento" na vitrine; é acessibilidade (WCAG 2.2.2).
- **`Carrossel` dentro do módulo Talentos.** Custo: se outro app precisar, move-se para `src/ui/`.
- **Uma só linha de texto (missão e processo seletivo) por instituição.** Custo: histórico de versões
  do texto fica só na auditoria de colunas, sem o conteúdo anterior.

### Decisões da Diretoria na conferência (18/12/2026)

1. **ADR-051 aceita:** imagens do carrossel públicas pela rota do Elo, nas condições da ADR.
2. **Frases afirmativas fixas no código**, com os textos padrão acima.
3. **Vagas em destaque:** as 3 mais recentes, só do tipo vaga. Escolha manual fica no roadmap.
4. **Sem contagem de visitas:** acompanhamento por cadastros concluídos por mês.
5. **Menu:** "Divulgação do Talentos" no grupo "Gestão de pessoas" (#382), com ícone próprio.
6. **Botão "Compartilhar" entra na entrega 1 de 2** (tela de Administração, ao lado de "Ver a página
   pública").
7. **Pré-visualizar antes de salvar fica no roadmap** (o link "Ver a página pública" atende por ora).

## Correção: permissões do Talentos e "Aplicar atualização" (#378)

Especificada em 15/12/2026. É uma correção de manutenção, sem tela nova e sem tabela nova.

### O que a investigação do código mostrou (a issue partia de outra premissa)

A issue #378 supunha que faltava o manifesto do Talentos em `MODULOS` e que, por isso, as permissões
`talentos.*` nunca chegavam aos perfis. O código diz outra coisa:

- As permissões do Talentos **já estão** em `PERMISSOES_INICIAIS` (`src/nucleo/estrutura/dados-iniciais.ts`,
  entregas T2 e T3): `talentos.cargos.gerenciar`, `modelos_etapas.gerenciar`, `vagas.gerenciar`,
  `candidaturas.ver_todas` e `candidaturas.avancar` para Departamento Pessoal e Diretoria, e
  `candidaturas.avancar` para Coordenação de serviço. "Aplicar atualização" (`prepararEstrutura`) grava
  tudo o que está em `PERMISSOES_INICIAIS`, e `conferirEstrutura` já avisa "Atualizar" quando falta.
- Os itens "Cargos", "Modelos de etapas" e "Vagas e candidatos" de Administração **já estão** em
  `src/plataforma/navegacao.ts`, ligados a essas permissões (o Talentos não tem tela de colaborador
  dentro de um app, só páginas de Administração e as páginas públicas do candidato).
- Portanto, em uma instituição em produção, quem tem Diretoria ou Departamento Pessoal passa a ver
  os itens **depois de rodar "Aplicar atualização"** uma vez (Administração › Atualização do Elo). Esse
  passo é o mesmo de qualquer entrega que traz permissão nova; o que faltou foi lembrar a Diretoria de
  fazê-lo e ter teste que garanta isso.

### Decisão: não criar manifesto para o Talentos

> **Superada pela #436 (ADR-054):** o Talentos agora tem manifesto e é app no menu; ver a seção "Talentos como app no menu e porta do candidato" abaixo.

Criar o manifesto, como a issue pedia, **não é o caminho certo**, por três motivos:

1. O manifesto declara um app com `rota` própria e `menu` com ao menos um item, e `menuDoUsuario`
   monta os links como `<rota>/<caminho>`. A rota `/talentos` já é a **porta pública do candidato**
   (fora da casca do colaborador); um app com essa rota apareceria como cartão no portal levando a
   uma página que não é de colaborador.
2. Os itens de Administração ficam em `/admin/...`, fora de qualquer `rota` de módulo; o manifesto
   não consegue expressá-los sem mudar o contrato do Núcleo (`src/nucleo/modulos/manifesto.ts`).
3. O Talentos não traz perfil novo (usa `departamento_pessoal`, `diretoria` e `coordenacao_servico`,
   que já existem), e as permissões já têm seu lugar. Um manifesto seria só duplicação.

`src/modulos/talentos/manifesto.ts` continua só com `ID_TALENTOS`. Se a Diretoria um dia quiser o
Talentos como app no portal (com cartão e menu próprio), é outra proposta, que exige decidir a rota
do app separada da porta do candidato.

### O que construir

Frente: **regras e dados** (só testes e texto; nenhum código de produção muda de comportamento).

1. **Teste de "Aplicar atualização" com o Talentos** (em `tests/nucleo/conferir-estrutura.test.ts` ou
   arquivo novo ao lado): em banco de teste com o Núcleo preparado **sem** as permissões `talentos.*`,
   `conferirEstrutura` devolve `desatualizada: true` e `permissoesFaltando` > 0; depois de
   `prepararEstrutura` (com `ESTRUTURA_DOS_MODULOS`), as 5 permissões chegam a Departamento Pessoal e
   Diretoria, `candidaturas.avancar` chega a Coordenação de serviço, e `conferirEstrutura` volta a
   `desatualizada: false`. Rodar duas vezes não duplica nada.
2. **Teste de quem vê o quê no menu** (`navegacaoDoUsuario`): com as permissões acima aplicadas, Diretoria
   e Departamento Pessoal veem "Cargos", "Modelos de etapas" e "Vagas e candidatos"; Coordenação de
   serviço vê só "Vagas e candidatos"; Funcionário e Leitura não veem nenhum dos três; com
   `estruturaPendente`, nenhum aparece.
3. **Guarda contra esquecimento**: teste que lê o código-fonte de `navegacao.ts` e do módulo e confere
   que toda permissão `talentos.*` usada no código (`aplicacao/` e `navegacao.ts`) está em
   `PERMISSOES_INICIAIS`. Assim, uma permissão nova do Talentos sem linha em `PERMISSOES_INICIAIS`
   quebra o `npm run verificar`, em vez de sumir do menu em produção.
4. **Texto de ajuda**: em `src/app/(elo)/ajuda/assuntos.tsx`, nos assuntos de Cargos, Modelos de etapas e
   Vagas, dizer: "Se o item não aparece em Administração, peça a quem administra o Elo para clicar em
   Aplicar atualização (Administração › Atualização do Elo)." Sem nome próprio de instituição.
5. Não mexer em `registro-modulos.ts`, `manifesto.ts` nem no Núcleo.

### Depois de publicado (ação da Diretoria, pelo navegador)

Em cada instituição já em produção, quem tem acesso de Administração abre **Administração ›
Atualização do Elo** e clica em **Aplicar atualização** uma vez. O menu mostra o aviso "Atualizar"
enquanto faltar. Nenhum comando é necessário.

### Fica de fora

Manifesto e cartão do Talentos no portal; mudar o contrato de manifesto para aceitar itens de
Administração; mudar rota pública do candidato.

### Critérios de pronto

- `npm run verificar` e `npm run build` verdes, com os testes 1 a 3.
- Na prévia (demonstração): entrando como Diretoria, aparecem "Cargos", "Modelos de etapas" e "Vagas e
  candidatos" em Administração, e a Ajuda traz a dica do item 4.

### Decisões tomadas sozinho

- **Não criar manifesto** (acima). Custo se estiver errado: a Diretoria querendo o Talentos como app no portal
  precisa de uma proposta nova, com mudança no contrato de manifesto do Núcleo.
- **Entrega só com testes e texto de ajuda**, porque o defeito descrito não existe no código; o que
  existe é falta de teste e de aviso. Custo se estiver errado: se uma instituição real continuar sem os
  itens depois de "Aplicar atualização", a causa é outra (por exemplo, perfil sem a permissão
  desativada à mão em Acessos) e vira nova issue.

## Página pública do Talentos mais empolgante (#438, especificado em 21/12/2026)

Sem ADR: não muda a arquitetura (mesma tabela da divulgação, mesma rota de imagem, nenhum dado vem de
outro app). Soma-se à "Divulgação pública do Talentos" (#380, ADR-051). **Construir depois da entrega da
#436** (especificação aprovada em 22/12/2026), para as duas não mexerem ao mesmo tempo nas mesmas telas: a
página pública fica em `/talentos-vagas` e a edição em `/talentos/divulgacao`, dentro do app Talentos.

### Objetivo e para quem

Quem chega pela primeira vez à página pública decide se vale a pena se candidatar. Hoje só vê texto.
Passa a ver, em ordem: o carrossel de fotos abrindo a página, depoimentos de quem trabalha na
instituição, números de impacto e a lista de benefícios. Quem edita é a mesma pessoa de hoje
(`talentos.divulgacao.gerenciar`), pela mesma tela de divulgação, sem ajuda do Desenvolvedor.

### Decisões da Diretoria (da issue #438)

1. Depoimento **sem foto** (evita consentimento de imagem e troca de foto quando a pessoa sai).
2. Números de impacto **digitados à mão**; nunca puxados de outro app (um app não lê outro).
3. Limites: até **3** depoimentos, **4** números de impacto e **6** benefícios.
4. Fora: números automáticos de outros apps; qualquer mudança de cor, fonte ou medida.

### Usuários e permissões

Nada novo. Leitura pública sem sessão (como a divulgação de hoje); editar e gravar exige
`talentos.divulgacao.gerenciar` (`departamento_pessoal` e `diretoria`). Sem mudança no Núcleo.

### Entidades (migração SQL nova, próximo número livre na construção; nunca editar a 0016)

Três colunas novas em `talentos.divulgacao` (a linha única ativa), todas `jsonb` e opcionais, como
`opcoes` em `conhecimento` (só armazenamento; formato e limites validados na aplicação por esquema zod
declarado em `definirTabela`):

| Coluna | Formato (lista, na ordem em que aparece) |
| --- | --- |
| `depoimentos` | até 3 × `{ nome, cargo, texto, consentimento: { em, por } }` |
| `numeros` | até 4 × `{ valor, legenda }` |
| `beneficios` | até 6 × `{ texto }` |

Por que numa coluna e não em tabela por item: a edição é uma lista curta salva de uma vez; uma só
versão (`versao`) protege contra duas pessoas editando juntas; a ordem é a da lista, sem `posicao`.
Custo se a Diretoria quiser histórico por item: trocar por tabela própria (outra migração).
`sigilo`: `depoimentos` é `pessoal` (traz nome e cargo de quem trabalha na instituição e quem confirmou o
consentimento; é publicado por vontade da pessoa, regra 8, mas continua dado pessoal); `numeros` e
`beneficios` sem sigilo. Nenhuma coluna de candidato é lida.

### Regras de negócio (cada uma com teste)

1. **Limites:** mais de 3 depoimentos, 4 números ou 6 benefícios são recusados com mensagem em
   português. Tamanhos: nome do depoimento até 80 caracteres, cargo até 80, texto do depoimento até
   400; valor do número até 20, legenda até 120; benefício até 120.
2. **Item pela metade é recusado:** depoimento exige nome, cargo e texto; número exige valor e legenda;
   benefício exige texto. Item totalmente em branco é descartado (é assim que se retira um item).
3. **Valor do número é texto livre** ("1.200", "30 anos", "+500"); o sistema não calcula nem formata.
4. **Texto simples sempre:** nunca HTML; quebras de linha viram espaço (campos de uma linha).
5. **Seção sem item some** da página pública (regra 5 da divulgação): sem depoimento, sem a seção
   "Quem trabalha aqui conta"; sem número, sem "A instituição em números"; sem benefício, sem
   "Benefícios de trabalhar aqui".
6. **Salvar** usa `atualizar` com a versão lida (conflito pede para reabrir) e `registrarAuditoria`
   com as colunas alteradas (`depoimentos`, `numeros`, `beneficios`), nunca o texto. Se a linha de
   divulgação ainda não existe, `salvarDivulgacao`/novo caso de uso a cria (inclusão auditada).
7. **Quem salva:** só `talentos.divulgacao.gerenciar`; os demais recebem "sem permissão".
8. **Consentimento (guardado, decisão da Diretoria 22/12/2026):** cada depoimento tem a marcação "Esta
   pessoa concordou em ter o nome, o cargo e o texto publicados". Sem ela, aquele depoimento não é gravado.
   Ao salvar, cada depoimento guarda `consentimento.em` (data) e `consentimento.por` (o mesmo
   identificador de quem salvou que a auditoria usa). Depoimento que não mudou mantém o consentimento
   anterior; depoimento novo ou com nome, cargo ou texto alterado exige marcar de novo e grava data e
   pessoa novas. Marcar de novo sem mudar o texto **renova** a data (regra 12). A leitura pública nunca
   devolve o `consentimento` (regra 11).
9. **Banner:** com pelo menos uma imagem ativa, o carrossel é o primeiro bloco do conteúdo, antes do
   título e de qualquer texto; sem imagem, a página abre como hoje, pelo título. O carrossel deixa de
   aparecer depois de "Quem somos".
10. **A página pública continua sem ler tabela de candidato** (teste da regra 12 da #380 cobre também
    as colunas novas).
11. A leitura pública devolve só os campos dos itens (`nome`, `cargo`, `texto`; `valor`, `legenda`; `texto`);
    nada do restante da linha, nem o `consentimento`.
12. **Depoimento antigo (decisão da Diretoria 22/12/2026):** na edição, depoimento com `consentimento.em`
    há mais de 6 meses mostra o aviso "Confirmado há mais de 6 meses: confira se a pessoa ainda está na
    instituição e se concorda; marque de novo para renovar." A página pública não muda (o aviso é só para
    quem edita). Teste com data fixa: 6 meses menos um dia sem aviso; 6 meses e um dia com aviso.

### Telas

**1. Página pública (`/talentos-vagas`, ou `/talentos` até a #436).**

- Quem usa: visitante decidindo se se candidata; caminho mais curto até a conta: **1 clique**, como hoje.
- **Primeira dobra:** barra de cima (`MarcaElo`, "Entrar"), o `Carrossel` (proporção fixa, sem pular ao
  carregar) e logo abaixo o título, a frase afirmativa e a ação principal "Criar minha conta" com
  "Entrar" (logado: "Ir para meu currículo"). Em celular a ação principal tem de aparecer na primeira
  tela sem rolar muito: o carrossel mantém a proporção 16:9 (não fica mais alto que isso).
- **Ordem do restante:** processo seletivo, "Quem somos", **"Quem trabalha aqui conta"** (depoimentos),
  **"A instituição em números"**, **"Benefícios de trabalhar aqui"**, "Vagas em destaque", "Como se
  candidatar". Depoimentos e números vêm antes das vagas porque convencem; as vagas fecham com a ação.
- **Depoimentos:** cartões em lista (uma coluna no celular, até três lado a lado em tela larga), cada
  um com a citação, o nome e o cargo em texto; sem foto. Semântica de citação (`blockquote`).
- **Números:** grade de até 4 destaques: número grande e legenda abaixo; sem gráfico (são textos livres,
  não dados medidos), portanto fora da habilidade `graficos`. Leitor de tela lê "valor, legenda".
- **Benefícios:** lista (`ul`) com marcador, uma coluna no celular e duas em tela larga.
- **Componentes de `src/ui/`:** `Botao`/`LinkBotao`, `MarcaElo`, `Aviso`, `EstadoVazio`; do módulo,
  `Carrossel`. **Peças que faltam, dentro do módulo, sem mexer no Núcleo:** `telas/depoimentos.tsx`,
  `telas/numeros-de-impacto.tsx` (destaque numérico simples). Se outro app precisar, sobe para
  `src/ui/` em outra proposta.
- **Estados:** sem conteúdo: a seção some (regra 5); erro ao ler a divulgação: a página aparece só com o
  que não depende dela (como hoje, nunca falha inteira). Sem "gravando": é só leitura.
- **Teclado e celular:** uma coluna; "pular para o conteúdo" continua o primeiro item e leva à ação
  principal, não ao carrossel; ordem de foco = ordem visual; os cartões não são clicáveis.

**2. Edição (Divulgação do Talentos).**

- Quem usa: RH/DP ou Diretoria; caminho mais curto: abrir, preencher, "Salvar" (2 cliques por seção).
- **Estrutura:** a tela hoje tem "Textos" e "Imagens do carrossel". Entram três seções novas, entre "Textos" e as imagens, nesta ordem: "Depoimentos (0 de 3)",
  "Números de
  impacto (0 de 4)", "Benefícios (0 de 6)", cada uma num `Secao` com formulário próprio e botão próprio
  ("Salvar depoimentos", "Salvar números", "Salvar benefícios"), para uma seção não atrapalhar a outra.
  Todas gravam a mesma linha com a versão lida.
- **Formulário:** fixo, com o número máximo de linhas visíveis (3, 4 ou 6 grupos de `Campo`), em vez de
  "adicionar/remover" dinâmico: sem JavaScript extra, funciona no teclado e no celular, e **deixar o
  grupo em branco retira o item**. Rótulos sempre visíveis ("Nome", "Cargo", "Depoimento"; "Número",
  "O que ele significa"; "Benefício"), com dicas do formato esperado ("Ex.: 1.200, 30 anos, +500"
  para número) e contador de caracteres no texto do depoimento. Sem nomes próprios de instituição nos
  exemplos.
- **Ordem:** a da tela, de cima para baixo; sem botões subir/descer (trocar o conteúdo dos grupos basta
  para listas tão curtas).
- **Consentimento (regra 8):** uma caixa de marcação em **cada** depoimento, com o texto da regra; abaixo dela,
  quando já houver, "Confirmado em <data> por <nome de quem confirmou>". Depoimento com mais de 6 meses
  mostra o aviso da regra 12 (`Aviso` de atenção, junto do depoimento).
  Dica fixa no alto da seção: "Depoimento é público: qualquer pessoa na internet pode ler. Publique só
  com a concordância de quem o deu."
- **Estados:** vazio: grupos em branco com a dica "Nada cadastrado: esta seção não aparece na página
  pública."; gravou: `?ok=` "Depoimentos salvos." (e equivalentes); erro (item pela metade, limite,
  versão antiga, falta o consentimento): `Aviso` dizendo qual item e o que fazer, **sem apagar o que foi
  digitado** (`FormularioComErro`); sem permissão: como hoje (item fora do menu, rota recusa).
- **Ação sem volta:** não há; salvar com um grupo em branco retira o item da página, e a dica da seção
  diz isso antes do botão. O conteúdo anterior não é recuperável pela tela (a auditoria guarda só as
  colunas, não o texto).
- "Ver a página pública" continua; o texto da descrição da tela passa a citar os novos conteúdos.
- **Dica nas imagens do carrossel (decisão da Diretoria 22/12/2026):** junto do campo de descrição de cada
  imagem, a dica fixa "A foto abre a página: descreva o que ela mostra como um convite (ex.: equipe em
  reunião). É o que o leitor de tela lê."

**3. Ajuda e documentação.** A Ajuda da edição de divulgação e a seção da especificação da #380 citam
as três novas seções (textos sem nome próprio). O manual segue o que a Ajuda diz.

### Fica de fora

- Foto no depoimento, números automáticos de outros apps, vídeo no banner, reordenar por arrastar,
  histórico por item e pré-visualização antes de salvar (esta já está nas sugestões da #380).
- Mudança de cor, fonte ou medida (identidade visual existente).

### Melhorias de experiência de uso (decididas na conferência, 22/12/2026)

- Quantos itens estão visíveis: já coberto pelos títulos das seções ("Depoimentos (2 de 3)").
- Aviso de depoimento com mais de 6 meses: **incluído** (regra 12).
- Dica para descrever as fotos do carrossel como convite: **incluída** (Telas, edição).

### Decisões tomadas sozinho (custo se estiverem erradas)

1. **Colunas jsonb em `divulgacao`** em vez de tabelas por item: simples e com uma versão só. Se a
   Diretoria quiser histórico, reordenar ou auditar cada item, vira tabela própria (nova migração e
   migração dos dados).
2. **Formulário de linhas fixas** (sem "adicionar/remover"): menos código e mais acessível; custo: a tela
   fica comprida com 6 benefícios. Trocar por lista dinâmica é só tela.
3. ~~Consentimento não guardado~~: substituída pela decisão da Diretoria (regra 8, consentimento guardado).
4. **Limites de caracteres** da regra 1 (400 no depoimento etc.): chute de tamanho de cartão; ajustar é
   mudar uma constante e o teste.
5. **Ordem das seções** (depoimentos e números antes das vagas): pela pesquisa da proposta, que põe
   prova social antes da ação; trocar é só tela.
6. **Sem ADR**, pelo que consta no começo desta seção.

### Decisões da Diretoria na conferência (22/12/2026)

1. **Guardar o consentimento** em cada depoimento: data e quem confirmou (regra 8).
2. Confirmados a **ordem e os títulos** das seções da página pública.
3. Confirmados os **limites de tamanho** da regra 1.
4. **Incluir** o aviso de depoimento com mais de 6 meses (regra 12) e a dica das fotos do carrossel.
5. Confirmado o **formulário de linhas fixas** (decisão 2 acima).
6. Construir **depois da entrega da #436** (começo desta seção).

### Frentes

`regras e dados` (migração, esquema, caso de uso de salvar e leitura pública, testes), `telas` (página
pública, edição, Ajuda).

### Entrega

Uma entrega, conferível na prévia: o conteúdo todo mexe na mesma tabela e nas mesmas duas telas.

### Critérios de pronto (conferência na prévia)

- [ ] Na edição, cadastrar 2 depoimentos (com a caixa de consentimento), 3 números e 4 benefícios
  fictícios; salvar; mensagem de sucesso em cada seção.
- [ ] Em janela anônima, a página pública abre com o carrossel antes de qualquer texto, e depois do
  título e da ação principal aparecem depoimentos, números e benefícios; sem foto nos depoimentos.
- [ ] Esvaziar uma seção e salvar: ela some da página pública.
- [ ] Sem nenhuma imagem: a página abre pelo título, como antes; sem nenhum conteúdo novo: igual a hoje.
- [ ] Tentar salvar depoimento sem a caixa, com item pela metade ou além do limite: aviso claro e o que
  foi digitado continua na tela.
- [ ] No celular, a ação "Criar minha conta" aparece sem rolar muito e as seções ficam em uma coluna.
- [ ] Quem não tem a permissão não vê nem grava a edição.
- [ ] Depois de salvar, cada depoimento mostra "Confirmado em <data> por <nome>"; alterar o texto sem marcar
  de novo é recusado com aviso.
- [ ] Na demonstração, um depoimento fictício confirmado há mais de 6 meses mostra o aviso de revisão.
- [ ] Cada imagem do carrossel mostra a dica para descrever a foto como convite.

## Talentos como app no menu e porta do candidato em `/talentos-vagas` (#436)

Proposta da Diretoria (21/12/2026). **Esta seção substitui a "Decisão: não criar manifesto para o Talentos"
(#378)**: o motivo 1 dela (conflito de rota) deixa de valer porque a porta do candidato muda de endereço; os
motivos 2 e 3 são resolvidos abaixo. As demais regras do Talentos não mudam; só mudam **onde as telas moram**.

### Objetivo e para quem

Quem usa as telas de gestão (Diretoria, Departamento Pessoal e Coordenação de serviço) passa a achar o Talentos
como app, no grupo "Apps" do menu e como cartão no início, com as telas dentro. Administração deixa de ter o
grupo "Gestão de pessoas". O candidato continua com a mesma porta pública, só que em outro endereço.

### Endereços (decisão da Diretoria)

| Antes | Depois |
| --- | --- |
| `/talentos` (porta pública do candidato) | `/talentos-vagas` |
| `/talentos/vagas`, `/talentos/curriculo`, `/talentos/candidaturas`, `/talentos/entrar`, `/talentos/cadastro`, `/talentos/confirmar`, `/talentos/esqueci`, `/talentos/redefinir`, `/talentos/imagem/<id>` | o mesmo caminho sob `/talentos-vagas/...` |
| `/i/<código>/talentos/...` | `/i/<código>/talentos-vagas/...` |
| `/admin/vagas` (e `/admin/vagas/<id>`, `/admin/vagas/<id>/candidato/<id>`) | `/talentos` (e `/talentos/vagas/<id>`, `/talentos/vagas/<id>/candidato/<id>`) |
| `/admin/cargos` (e `/<id>`, `/caracteristicas`) | `/talentos/cargos` (e `/<id>`, `/caracteristicas`) |
| `/admin/modelos-etapas` | `/talentos/modelos-etapas` |
| `/admin/divulgacao` | `/talentos/divulgacao` |

- **Sem redirecionamento** do endereço antigo (Diretoria): a divulgação pública saiu em 19/12 e nenhum link foi
  divulgado. `/talentos` passa a ser a tela do colaborador; quem abrir `/talentos` sem entrar vai ao login de
  sempre (`/entrar`). `/i/<código>/talentos/...` deixa de existir e responde "Página não encontrada" (o
  middleware já responde 404 a qualquer `/i/...` que não reescreve). **Se a divulgação for compartilhada antes da
  entrega, avisar a Diretoria antes de seguir sem redirecionamento** (observação 2 da proposta).
- As telas antigas em `/admin/...` **somem**, sem redirecionamento: são telas internas, recentes, e nada pode ficar
  duplicado em Administração.
- Links que já saíram por e-mail de teste (`.../i/<código>/talentos/confirmar?...`) deixam de funcionar; só há
  dados fictícios e de teste, então não há candidato real afetado (confirmar com a Diretoria na conferência).

### Decisão de arquitetura: manifesto do Talentos e contrato do Núcleo (ADR-054)

O contrato do manifesto **precisa mudar em um ponto, pequeno** (mudança no Núcleo pedida pela proposta):

1. **Rota do app e porta pública em rotas diferentes não exige mudança**: o manifesto só declara `rota`
   (`/talentos`); a porta do candidato é de fora do contrato (rotas públicas, `src/app/(talentos)`), como
   já era para o Talentos e para a Rede. `validarRegistro` continua exigindo rota única; não há conflito.
2. **Os itens de menu passam a ser de dentro da rota do app** (`/talentos/cargos` etc.), então o motivo 2 da
   decisão antiga (itens em `/admin/...`) some. Nada em Administração precisa do manifesto.
3. **Mudança no contrato:** `permissaoAcesso` e a `permissao` de cada item do menu aceitam **uma permissão ou uma
   lista ("qualquer uma destas")**. Motivo: "Vagas e candidatos" hoje abre para quem tem
   `talentos.vagas.gerenciar` **ou** `talentos.candidaturas.ver_todas` **ou** `talentos.candidaturas.avancar`
   (esta, em qualquer escopo), e o app deve abrir para quem tem qualquer uma das permissões do Talentos.
   Sem isso, quem hoje vê "Vagas e candidatos" só por uma delas (por exemplo, num perfil editado, ADR-049)
   perderia o acesso. Retrocompatível: texto simples continua valendo; os outros manifestos não mudam.
   `menuDoUsuario` e o `superRefine` (permissão usada precisa estar declarada) tratam as duas formas.
4. **Permissões (decisão da Diretoria, 22/12/2026):** o manifesto declara `permissoes` (as 6 `talentos.*` com
   descrição) **e passa a ser dono das ligações com os perfis** em `permissoesPorPerfil`, como os outros apps. As
   linhas `talentos.*` saem de `PERMISSOES_INICIAIS` (`src/nucleo/estrutura/dados-iniciais.ts`), para haver uma
   fonte só. `perfis` e `permissoesRetiradas` ficam vazios; nenhum perfil novo. **Teste obrigatório:** o conjunto
   de pares (perfil, permissão) do Talentos depois da mudança é exatamente o de antes (Departamento Pessoal e
   Diretoria com as 6; Coordenação de serviço só com `candidaturas.avancar`), e "Aplicar atualização" numa
   instituição já preparada não acrescenta nem retira nenhuma ligação (perfis editados à mão, ADR-049, continuam
   como estão).

### Manifesto

`src/modulos/talentos/manifesto.ts` passa a exportar `manifesto = defineModulo({...})` (mantém `ID_TALENTOS`):

- `id: 'talentos'`, `nome: 'Talentos'`, `schema: 'talentos'`, `rota: '/talentos'`, `icone` e `descricao` (abaixo).
- `permissaoAcesso`: qualquer uma de `talentos.vagas.gerenciar`, `talentos.candidaturas.ver_todas`,
  `talentos.candidaturas.avancar`, `talentos.cargos.gerenciar`, `talentos.modelos_etapas.gerenciar`,
  `talentos.divulgacao.gerenciar`.
- `menu`, nesta ordem, sem `secao` (são só 4 itens):
  1. "Vagas e candidatos", caminho `/` (página inicial do app), qualquer uma de `vagas.gerenciar`, `candidaturas.ver_todas`, `candidaturas.avancar`.
  2. "Cargos", `/cargos`, `talentos.cargos.gerenciar`.
  3. "Modelos de etapas", `/modelos-etapas`, `talentos.modelos_etapas.gerenciar`.
  4. "Divulgação do Talentos", `/divulgacao`, `talentos.divulgacao.gerenciar`.
- `eventos: { publica: [], consome: [] }`, `indicadores: []`.
- Entra em `MODULOS` (`src/plataforma/registro-modulos.ts`). **Não** entra em `TABELAS_DOS_MODULOS`: as tabelas já
  vêm do banco (`TABELAS_NO_BANCO` e migrações); o Desenvolvedor segue o que os módulos já no banco fazem e
  confirma que "Aplicar atualização" e `conferirEstrutura` continuam iguais (o teste de `permissoes-talentos` cobre).
- Entra em `ICONE_DO_APP` (`src/plataforma/icones-dos-apps.ts`), reaproveitando um ícone que já existe (sugestão:
  `vagas`).
- Não entra em `FAMILIAS`: é um app solto, como Orçamento.

Descrição do cartão: "Cargos, vagas e candidatos: abra vagas, acompanhe cada etapa e cuide da divulgação."

### Usuários e permissões

Nada muda em quem vê e quem altera. Departamento Pessoal e Diretoria veem os 4 itens; Coordenação de serviço vê
o app com **só** "Vagas e candidatos" (e, dentro dele, só as vagas do próprio escopo, como hoje); Funcionário,
Leitura e demais perfis não veem o app. Com estrutura pendente, o app não aparece. App fora do plano da
instituição (ADR-048) continua sem entrar no menu e a rota mostra o aviso de sempre.

### Regras (com teste)

1. **Menu:** `navegacaoDoUsuario` mostra "Talentos" no grupo "Apps" para quem tem qualquer permissão do Talentos, com os
   itens conforme a permissão de cada um (matriz acima); não mostra para Funcionário e Leitura; não mostra com
   `estruturaPendente` nem com o Talentos em `desligados`.
2. **Administração limpa:** nenhum dos 4 itens, nem a seção "Gestão de pessoas", aparece mais em Administração
   (`ORDEM_DAS_SECOES` perde "Gestão de pessoas"); o teste de `menu-administracao` é atualizado (a contagem para
   agrupar, `LIMITE_PARA_AGRUPAR`, é conferida de novo). Nenhuma rota `/admin/cargos`, `/admin/vagas`,
   `/admin/modelos-etapas` ou `/admin/divulgacao` sobra (teste que lista as pastas de `src/app/(elo)/admin`).
3. **Porta do candidato:** `reescreverCaminhoTalentos` só reconhece `/i/<código>/talentos-vagas[/...]` e devolve
   `/talentos-vagas[/...]`; `/i/<código>/talentos` e `/i/<código>/talentos/...` não reescrevem (404). O cabeçalho da
   instituição continua apagado quando vem do navegador.
4. **Links montados** (`caminhoDoTalentos`, `rotasDoTalentos`, moldura do candidato, e-mails de confirmação e
   redefinição, link "Ver a página pública"/"Compartilhar", link da Rede, atalhos e textos da Ajuda): todos
   `.../talentos-vagas/...`; e-mail sai sempre `<origem>/i/<código>/talentos-vagas/...`. A URL de imagem pública
   passa a `/talentos-vagas/imagem/<id>` (continua a única rota que entrega arquivo sem sessão; mesmas regras da ADR-051).
5. **Acesso às telas do app:** sem sessão → `/entrar`; estrutura pendente → `/admin/estrutura`; app fora do plano →
   aviso; sem nenhuma permissão do Talentos → `/`; dentro, cada tela confere a própria permissão pelo
   `Autorizador`, como já faz (nada afrouxa). Coordenação, ao abrir `/talentos/cargos` pelo endereço, é mandada
   para `/` (como hoje em `/admin/cargos`).
6. **Cookie e sessão do candidato** não mudam (`elo_candidato`, `path: '/'`). A saída continua apagando o cookie.
7. O app aparece no cartão do início apenas para quem o vê no menu.

### Telas

Todas as telas já existem; **só mudam de lugar** (mesmo conteúdo, mesmos componentes de `src/ui/`, mesmos
estados e textos). O que muda:

- **Caminho mais curto:** quem abre "Talentos" no menu cai direto em "Vagas e candidatos" (1 clique; era
  Administração › Gestão de pessoas › Vagas e candidatos). O cartão do início leva ao mesmo lugar.
- **Menu:** grupo "Apps" › "Talentos" › Vagas e candidatos, Cargos, Modelos de etapas, Divulgação do Talentos. O
  menu abre sozinho no app e no item da tela atual (comportamento dos outros apps).
- **Trilha de navegação** (primeira dobra de cada tela): "Início › Talentos › Cargos" (antes "Início ›
  Administração › Cargos"); na página inicial do app: "Início › Talentos". Detalhe de vaga: "Início › Talentos ›
  <nome da vaga>"; detalhe de cargo: "Início › Talentos › Cargos › <nome do cargo>".
- **Ação principal e estados** de cada tela: iguais aos de hoje (não se redescrevem aqui).
- **Estados novos:** "sem permissão" e "app fora do plano" usam os componentes dos outros apps
  (`bloqueioDoPlano`, redirecionamento para `/`); "banco ainda não disponível" mantém o texto atual.
- **Celular e teclado:** nada novo; a ordem do teclado é a das telas atuais.
- **Cor do app (decisão da Diretoria, 22/12/2026): o Talentos ganha cor própria nesta entrega.** O Desenvolvedor
  propõe a cor, testa contraste nos temas claro e escuro, compara com as dos outros apps (não pode confundir com
  nenhuma), registra em `docs/identidade-visual.md` e em `globals.css` (`data-app`). A Diretoria confere na prévia.
- **Textos que citavam Administração:** a Ajuda (assuntos de Cargos, Modelos de etapas, Vagas e Divulgação)
  diz "No menu Apps › Talentos" no lugar de "Administração"; a mensagem "peça para clicar em Aplicar
  atualização" continua, trocando "não aparece em Administração" por "não aparece no menu Apps". O assunto
  "Divulgação" cita `/talentos-vagas`. Sem nome próprio de instituição.
- **Pendência no início (decisão da Diretoria, 22/12/2026):** o quadro de pendências do início ganha, no grupo
  do Talentos, "N candidatura(s) espera(m) decisão" (singular/plural), com detalhe "Avance de etapa, aprove ou
  reprove." e ação "Ver vagas" → `/talentos`. Conta **toda candidatura em andamento (`em_andamento`) em vaga aberta**
  que a pessoa pode ver: Diretoria e Departamento Pessoal (`vagas.gerenciar` ou `candidaturas.ver_todas`), todas;
  Coordenação (`candidaturas.avancar`), só as vagas do próprio escopo, pela mesma regra de visibilidade da tela
  "Vagas e candidatos". Zero não mostra nada. Mesmo padrão das pendências de Requisições (`contadores...` no
  módulo, chamado pela página inicial); se o banco falhar, a pendência some sem quebrar o início.
- **Endereço completo em "Divulgação do Talentos" (decisão da Diretoria, 22/12/2026):** a tela mostra, escrito e
  selecionável, o endereço completo da página pública (`<origem>/i/<código>/talentos-vagas` em produção; na
  demonstração, o endereço local), ao lado de "Ver a página pública" e "Compartilhar", para copiar em cartaz,
  site ou mensagem.

### O que construir (ordem)

Frentes: **regras e dados** (manifesto, contrato, testes), **telas** (mudança de lugar e trilhas) e
**infraestrutura** (middleware).

1. Núcleo: `permissaoAcesso` e `permissao` do menu aceitam texto ou lista; `menuDoUsuario` e validação; testes de
   `tests/nucleo` do manifesto e do registro (inclui: permissão da lista não declarada é erro).
2. Porta do candidato: mover `src/app/(talentos)/talentos/` para `src/app/(talentos)/talentos-vagas/`;
   `caminho-talentos.ts` (regex, destino, comentário), `middleware.ts`, `plataforma/talentos.ts` (comentários e
   cookie), `moldura.tsx`, `aplicacao/divulgacao.ts` (URL da imagem), e-mails, rota da Rede, atalhos da Ajuda,
   `dados-iniciais.ts` (comentário). Testes existentes ajustados (`caminho-talentos`, `middleware-talentos`,
   `conta.test`, `divulgacao.test`, `erros-das-acoes-divulgacao`) e um teste novo: `/i/x/talentos` → 404.
3. App: mover as pastas de `(elo)/admin/{cargos,modelos-etapas,vagas,divulgacao}` para `(elo)/talentos/...`
   (`vagas` vira a página inicial `(elo)/talentos/page.tsx` e `(elo)/talentos/vagas/[id]/...`), um `layout.tsx`
   do app (padrão de `(elo)/orcamento/layout.tsx`: login, estrutura pendente, plano, acesso), todos os
   `redirect`/`href`/`revalidatePath` internos e as trilhas. Remover os layouts de `admin/*`.
4. `navegacao.ts`: tirar os 4 itens e "Gestão de pessoas" de Administração; manifesto em `MODULOS`; ícone.
5. Documentação: `CLAUDE.md` do módulo (escopo e rotas), seção "Decisão: não criar manifesto" marcada como
   superada por esta, ADR-051 e ADR-052 ganham nota "endereço trocado pela ADR-054" (só a nota, sem reescrever),
   `docs/especificacao-rede-endereco-unico.md` se citar o caminho.
6. Rodar `npm run verificar` (atenção a testes que percorrem `MODULOS`: ícone, ajuda, cor, família) e `npm run build`.

### Fica de fora

- Novo perfil ou permissão; outras pendências além das candidaturas em andamento.
- Redirecionamento do endereço antigo; mudança de qualquer regra de vagas, cargos, etapas ou divulgação.
- Mudar o login do candidato ou a tela pública (só o endereço).

### Critérios de pronto (na prévia)

1. Entrando como Diretoria ou Departamento Pessoal: "Talentos" aparece em "Apps" (e como cartão no início), com
   4 telas dentro; Administração não mostra mais "Gestão de pessoas" nem nenhuma delas.
2. Como Coordenação de serviço: "Talentos" mostra só "Vagas e candidatos". Como Funcionário: não aparece.
3. `/talentos` abre "Vagas e candidatos"; cada tela mostra "Início › Talentos › ..." na trilha.
4. Sem entrar, `/talentos-vagas` abre a divulgação do candidato e o cadastro, a entrada e as vagas funcionam em
   `/talentos-vagas/...`; o botão "Ver a página pública" e "Compartilhar" levam a `/talentos-vagas`.
5. Na demonstração, `/admin/cargos`, `/admin/vagas`, `/admin/modelos-etapas` e `/admin/divulgacao` não existem.
6. Como Diretoria, com candidaturas em andamento na demonstração: o início mostra "N candidaturas esperam decisão"
   no grupo do Talentos; como Coordenação, o número conta só as vagas do próprio serviço.
7. "Divulgação do Talentos" mostra o endereço completo da página pública, escrito.
8. O Talentos aparece com cor própria no menu e no cartão, legível nos temas claro e escuro.

### Decisões da Diretoria na conferência (22/12/2026)

1. A página pública ainda não foi divulgada: **segue sem redirecionamento** do endereço antigo.
2. Só houve e-mails de teste: os links antigos de confirmação e redefinição **podem deixar de funcionar**.
3. **Incluir agora** a pendência no início: conta toda candidatura em andamento em vaga aberta (seção Telas).
4. **Incluir agora** o endereço completo em "Divulgação do Talentos" (seção Telas).
5. Confirmado: o app abre para quem tem **qualquer uma das permissões atuais** do Talentos (sem permissão nova).
6. Confirmado: **"Vagas e candidatos" é a página inicial** do app.
7. **Cor própria nesta entrega** (substitui a decisão 3 abaixo, na parte da cor; o ícone segue reaproveitado).
8. Confirmado: telas de `/admin/...` **removidas sem redirecionamento**.
9. **Ligações perfil ↔ permissão passam para o manifesto** (substitui a decisão 5 abaixo; item 4 do ADR na seção
   de arquitetura).

### Decisões tomadas sozinho (custo se estiverem erradas)

1. **Contrato do manifesto com "qualquer uma destas permissões"** em vez de uma permissão nova de acesso: evita
   mexer em perfis e em "Aplicar atualização". Se a Diretoria preferir uma permissão nova `talentos.acessar`,
   é trocar o manifesto e dar a permissão aos 3 perfis (custo baixo, mas exige "Aplicar atualização").
2. **Vagas e candidatos é a página inicial** do app, por ser a única que a Coordenação vê. Se preferir uma tela
   de resumo, é uma tela nova (outra proposta).
3. **Sem cor própria** e ícone reaproveitado: dá para trocar depois sem refazer nada.
4. **Telas de `/admin/...` removidas sem redirecionamento**, no mesmo espírito da regra da Diretoria para a porta
   pública. Se alguém guardou o endereço antigo, vê "Página não encontrada" até usar o menu.
5. **Permissões ficam em `PERMISSOES_INICIAIS`** (manifesto só as descreve): se um dia a Diretoria quiser que o
   módulo seja dono das ligações, é mover as linhas para `permissoesPorPerfil`.

## Pendência do início sem as vagas de banco de talentos (#442, especificado em 22/12/2026)

**Objetivo:** o aviso "N candidaturas esperam decisão" do início volta a servir como aviso. Vaga de banco de
talentos não tem etapas (regra 5): a candidatura fica "em andamento" por tempo indefinido, sem decisão a tomar,
e inflaria o número. **Para quem:** Diretoria, Departamento Pessoal e Coordenação, que veem a pendência.

**Altera** a regra da seção "Talentos como app" (#436, "Pendência no início"): onde ela diz "toda candidatura
em andamento em vaga aberta", vale agora o texto abaixo. O resto daquela pendência (quem vê, escopo da
Coordenação, textos, "zero não mostra nada", falha do banco some sem quebrar o início) continua igual. A decisão
da #437 vale para as vagas comuns.

### Regra (com teste)

1. `candidaturasEsperandoDecisao` conta só candidaturas `em_andamento` de vagas **abertas** do tipo **`vaga`**,
   no escopo de quem vê. Vagas do tipo `banco_talentos` não entram, qualquer que seja o número de candidaturas.
2. Quem vê o quê não muda: Diretoria e Departamento Pessoal, todas as vagas comuns; Coordenação, só as do próprio
   escopo; quem não tem permissão continua recebendo `ErroPermissao`.
3. Vaga comum encerrada continua fora da conta (como hoje). Banco de talentos encerrado também.

### Telas

Nenhuma tela nova; os textos do início não mudam. O que muda é o número mostrado.

### Fica de fora

Contar bancos de talentos em outro lugar (a tela "Vagas e candidatos" continua mostrando o total de cada vaga,
inclusive bancos); qualquer aviso próprio de banco de talentos.

### Frentes e construção

Frente **regras e dados**, só no módulo Talentos: em `aplicacao/vagas.ts`, filtrar `v.tipo === 'vaga'` além de
`situacao === 'aberta'` (a lista de `listarVagas` já traz `tipo`) e ajustar o comentário da função.
Teste novo em `testes/vagas.test.ts`: com uma vaga comum e um banco de talentos abertos, cada um com
candidaturas em andamento, o número conta só as da vaga comum (para RH e para a Coordenação do escopo da vaga).
Atualizar a frase da pendência no `CLAUDE.md` do módulo. Sem migração, sem ADR (não é decisão de arquitetura).

### Critérios de pronto

Na prévia: com uma vaga comum e um banco de talentos abertos, cada um com candidaturas, o início mostra só as
candidaturas da vaga comum. Com candidaturas só no banco de talentos, a pendência não aparece.

### Decisões tomadas sozinho

1. **Banco de talentos encerrado também fora da conta** (já ficaria fora por estar encerrado). Custo se errado: nenhum.
2. **Sem aviso substituto para bancos de talentos.** Se a Diretoria quiser saber de currículos novos, é outra proposta.
