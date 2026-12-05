# Especificação — Módulo Avaliação de Serviços Sociais

- Situação: entrega 1 aprovada em 06/11/2026 pela Diretoria (formulário e painel validados no protótipo e na prévia)
- Dono do produto: Diretoria
- Nome: era "Avaliação Diagnóstica" até 06/11/2026; a rota continua `/avaliacao`.

## Objetivo

A equipe técnica da Assistência Social avalia cada pessoa atendida **quando ela é encaminhada ao
serviço (avaliação inicial)** e **uma vez por ano (acompanhamento anual)**, direto no Elo. Com as
avaliações da mesma pessoa lado a lado, a equipe vê se está havendo evolução na qualidade de vida;
a Diretoria e as coordenações acompanham os indicadores por serviço atual, sem identificar ninguém.

## Base técnica e legal

Cada grupo de perguntas tem fundamento em norma federal (LOAS, Tipificação Nacional — Resolução
CNAS 109/2009, NOB-SUAS 2012, LBI, Estatuto da Pessoa Idosa, RDC Anvisa 502/2021 e LGPD). O
quadro completo está em `dominio/fundamentos.ts` e na tela **Sobre o instrumento**. A periodicidade
anual e o índice de necessidade de cuidado são decisões técnicas da instituição, escritas como tal.

## Entregas

1. **Avaliação inicial e anual, comparativo da pessoa, painel por serviço atual, impressão e
   fundamento legal** — esta entrega.
2. Próximas (a combinar): ligação com o Cadastro Único de Pessoas (`pessoa_id`); uso do motor de
   avaliação (ADR-006) para instrumentos com escala.

## Usuários e permissões

| Perfil                                           | Pode                                                                                      | Permissão                                                             |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Diretoria                                        | Avaliar, abrir, corrigir, imprimir e comparar em todos os serviços; ver o painel de todos | `avaliacao.acessar`, `avaliacao.avaliar`, `avaliacao.painel` (global) |
| Coordenação de serviço                           | O mesmo, só nos serviços do seu escopo (serviço, área ou unidade)                         | as três, no escopo                                                    |
| Técnico avaliador                                | O mesmo, só nos serviços do seu escopo                                                    | as três, no escopo                                                    |
| Leitura (Conselho)                               | Só o painel, com números agregados, e a tela Sobre o instrumento                          | `avaliacao.acessar`, `avaliacao.painel`                               |
| Administração da plataforma, Financeiro e demais | Nada neste módulo (não veem atendidos)                                                    | —                                                                     |

## Entidades (planilha própria `avaliacao_assistencia`)

| Aba        | O que guarda                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Sigilo                                                                                            |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Avaliacoes | Tipo (inicial ou acompanhamento anual), iniciais, nascimento, sexo, prontuário (opcional), serviço atual (código e nome no dia), data da avaliação, evolução da pessoa e da família, principal cuidador, BPC, mãe solo, rede de apoio, cuidador idoso, mais de 1 PcD no núcleo, adultos acima de 30, isolamento, apoio de enfermagem, graus de deficiência e de dependência, ostomia (e qual), transporte, barreiras (códigos), observações, profissional, registro profissional, motivo da retirada | pessoal: identificação e cuidador; sensível: saúde, dependência, família, barreiras e observações |

A planilha é separada das demais porque guarda dados sensíveis de atendidos (ADR-011). O índice
de necessidade de cuidado não é guardado: a camada de aplicação calcula a cada leitura. Linhas
gravadas antes da coluna `tipo` contam como avaliação inicial.

## Regras de negócio (com teste)

1. Identificação só por iniciais (2 a 8 letras, guardadas em maiúsculas), data de nascimento e
   sexo. O nome completo não é pedido. Prontuário é opcional.
2. Tipo de avaliação obrigatório: **Inicial** (entrada no serviço) ou **Acompanhamento anual**.
3. Todas as perguntas são obrigatórias, menos prontuário e registro técnico. Ostomia "Sim" pede qual.
4. Barreiras: ao menos uma, ou "Nenhum dos itens" (que desmarca as demais). Abandono familiar,
   apropriação de rendimentos e as suspeitas de violência física, psicológica e sexual contam
   como **suspeita de violação de direitos** (aviso para seguir o fluxo de notificação e o CREAS).
5. A data da avaliação não pode ser futura; o nascimento precisa dar idade entre 0 e 129 anos.
6. Serviço atual: qualquer serviço ativo do Núcleo em que a pessoa avalia (escopo). Na correção,
   é preciso avaliar também no serviço anterior.
7. **Índice de necessidade de cuidado (0 a 12)**: grau de dependência II = 1 e III = 2; soma 1 cada
   um destes: isolamento, sobrecarga do cuidador, ausência de apoio adequado, sem rede de apoio,
   cuidador idoso, mãe solo, pessoa regrediu, família regrediu, suspeita de violação de direitos,
   cuidados de saúde (enfermagem ou ostomia). Mesmo cálculo do painel dos Novos Serviços 2027.
8. **Mesma pessoa** = mesmas iniciais, data de nascimento e sexo.
9. **Reavaliação anual**: vence 12 meses depois da avaliação mais recente da pessoa; "vence em
   breve" a partir de 30 dias antes; "atrasada" depois do vencimento.
10. **Comparativo**: avaliações da mesma pessoa nos serviços em que quem consulta avalia, da mais
    antiga para a mais recente; tendência da primeira para a última (índice menor = melhorou) e,
    item a item, o que melhorou ou piorou (perguntas descritivas, como BPC, sem tendência).
11. Correção grava só com a versão lida (outra pessoa alterou → aviso, nada é sobrescrito).
12. Nada é apagado: "Retirar avaliação" pede motivo, deixa `ativo = FALSE` e tira da lista e do painel.
13. Auditoria: inclusão; leitura ao abrir uma avaliação e ao abrir o comparativo; exportação ao
    abrir a ficha para imprimir; alteração com as colunas (nunca os valores); encerramento na retirada.
14. **Painel**: só números agregados das avaliações ativas dos serviços com `avaliacao.painel`.
    Retrato atual: cada pessoa conta uma vez, pela avaliação mais recente do período. Evolução
    entre avaliações: pessoas com duas ou mais, comparando a primeira e a última.

## Telas

1. **Avaliações** (`/avaliacao`): lista com tipo, índice, grau, violação e próxima avaliação
   (em dia, vence em breve, atrasada); cartões de reavaliações atrasadas e vencendo; filtros por
   iniciais, serviço e visão (todas, só a mais recente de cada pessoa, atrasadas, vencendo);
   ações Abrir, Ficha, Comparar (com 2+ avaliações) e Reavaliar.
2. **Nova avaliação** (`/avaliacao/nova`): o formulário em uma tela, em três colunas no computador.
   Com `?de=<avaliação>`, vira **Acompanhamento anual** com identificação, serviço e cuidador já
   preenchidos.
3. **Avaliação** (`/avaliacao/<id>`): corrigir, comparativo, imprimir ficha e retirar com motivo.
4. **Comparativo da pessoa** (`/avaliacao/<id>/comparativo`): cartões (avaliações, índice na
   primeira e na última, próxima avaliação), resumo da tendência, barras do índice por avaliação e
   tabela pergunta a pergunta; pronto para imprimir.
5. **Ficha para imprimir** (`/avaliacao/<id>/ficha`): folha A4 com tipo, próxima avaliação, todas
   as respostas, índice, assinatura e aviso de sigilo.
6. **Painel** (`/avaliacao/painel`): filtros de serviço e período; seis cartões; quatro partes —
   necessidade de cuidado (índice por pessoa com mediana; indicadores), evolução (entre avaliações
   da mesma pessoa; percebida pela equipe), dependência e transporte, análise por sexo (pirâmide
   por geração; indicadores entre mulheres e homens). Cada gráfico com "Ver os números".
7. **Painel para imprimir** (`/avaliacao/painel/imprimir`): o painel inteiro em uma coluna, com as
   tabelas abertas, cores no papel e nenhum quadro cortado na troca de página.
8. **Sobre o instrumento** (`/avaliacao/sobre`): quando avaliar, fundamento de cada grupo de
   perguntas, normas de referência, graus de dependência, cálculo do índice e decisões técnicas.

## Eventos

Nenhum nesta entrega.

## Indicadores

| Código                         | Cálculo                                                                            | Referência |
| ------------------------------ | ---------------------------------------------------------------------------------- | ---------- |
| avaliacao_indice_medio_cuidado | Média do índice de necessidade de cuidado na avaliação mais recente de cada pessoa | —          |

## Critérios de pronto

- [x] Regras de negócio com testes
- [x] Testes de acesso (quem avalia, quem só vê o painel, quem não vê nada)
- [x] `npm run verificar` verde
- [ ] Conferido pela Diretoria na prévia com dados fictícios

## Ajustes da onda 2 (issue #116): números do serviço para outros apps

- Situação: aguardando aprovação da Diretoria. Arquitetura: ADR-023. Contexto: `src/modulos/projetos/especificacao.md`,
  seção "Ligações, onda 2" (regras L1 a L6).
- A Avaliação passa a oferecer, no seu `index.ts`, a função **`indicadoresDoServico(servico)`**, entregue pela
  plataforma a Projetos e Parcerias (que não importam a Avaliação). Devolve só **dois** números, por serviço atual:
  - **índice médio de necessidade de cuidado** (regra 7; mesma conta do indicador
    `avaliacao_indice_medio_cuidado`, sobre a avaliação mais recente de cada pessoa no serviço);
  - **% de pessoas com reavaliação em dia** (regra 9: não vencida, incluindo "vence em breve").
- Cada número vem como `{ valor, base, motivo }`: `base` é o número de pessoas (mesma pessoa pela regra 8) com
  avaliação ativa no serviço. Com **base de 1 a 4**, `valor` vem vazio e `motivo = poucos_casos`; base 0 →
  `sem_dados`. A regra do mínimo de 5 está em função pura do Núcleo (`numeroAgregado`), usada aqui e na contagem
  de vínculos.
- **Sem permissão própria** e **sem dados pessoais**: nenhum campo além desses três (nem iniciais, nascimento,
  prontuário ou id de avaliação). Não grava auditoria de leitura individual (regra 13 trata leitura de ficha);
  grava nada, por ser agregado. Fica **de fora** (decisão da Diretoria, 13/11/2026): % que melhorou e % com
  suspeita de violação de direitos.
- Testes: serviço com 4 pessoas não revela valor; com 5 revela; pessoa com duas avaliações conta uma vez; serviço
  sem avaliação → `sem_dados`; a resposta não tem campos além dos três; o painel e o indicador existentes não mudam.

## Motor de avaliação e ligação com o Cadastro Único (issue #62)

- Situação: especificação aprovada; entregas 1 (motor), 2 (aplicação por pessoa) e 3 (vínculo das avaliações antigas) construídas. Arquitetura: ADR-026 (que detalha a ADR-006 e a ADR-007).
- Decisões da Diretoria na issue: o motor nasce **já pensado para os três eixos** (Assistência Social, Educação e
  Saúde/CER); a avaliação se liga ao Cadastro Único **direto por `pessoa_id`**.

### Objetivo e para quem

Dar à equipe de cada eixo instrumentos com escala (itens, domínios, escala de 0 a 3), aplicados em ciclos, com escore,
ligados à pessoa do Cadastro Único, para ver a evolução. Quem avalia: os mesmos perfis do módulo (Diretoria, coordenação
de serviço e técnico avaliador), no escopo do serviço.

### Entregas (ordem de construção)

1. **Motor** em `src/capacidades/motor-avaliacao/`: funções puras (sem planilha e sem tela) de instrumento versionado,
   validação das respostas, escore por domínio e total, e comparação entre ciclos. Testado com um instrumento fictício.
2. **Aplicação por pessoa** no módulo `avaliacao`: abas, casos de uso, permissões e telas para aplicar um instrumento a uma
   pessoa do Cadastro Único, fechar o ciclo e ver o comparativo.
3. **Vínculo das avaliações antigas**: a equipe confirma, uma a uma, a pessoa do Cadastro Único de cada avaliação por iniciais.

### Decisões tomadas sozinho (a Diretoria não respondeu)

- **Primeiro instrumento:** nenhum instrumento real está descrito nos documentos, e não vamos inventar. O motor é
  construído e testado com um instrumento **fictício** (escala 0 a 3). Instrumentos reais entram quando a Diretoria
  enviar nome e perguntas (sem dados reais), como entrega nova. *Custo se errado:* se a Diretoria queria o questionário atual
  como instrumento do motor, a conversão vira a próxima entrega, sem refazer o motor.
- **Ciclo:** período de avaliação de uma pessoa (inicial ou anual). Fecha quando a equipe conclui e assina; depois não se
  edita, e a correção cria nova aplicação ligada à anterior (ADR-007). **Enquadramento** é a classificação resultante do
  escore (faixas definidas por instrumento), com **justificativa obrigatória**. *Custo se errado:* só mudam as regras 6 a 9.

### Usuários e permissões

Sem permissão nova de entrada: `avaliacao.avaliar` aplica, fecha e corrige; `avaliacao.painel` vê agregados (mínimo de 5
pessoas, como no restante do módulo). Uma pessoa só aparece na escolha se `podeVerPessoa` do `Autorizador` permitir e se
tiver vínculo ativo com um serviço do escopo de quem avalia. Perfis sem acesso aos atendidos continuam sem ver nada.

### Entidades (mesma planilha `avaliacao_assistencia`; nenhuma aba nova no Núcleo)

| Aba          | O que guarda                                                                                                                    | Sigilo                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Instrumentos | Código, versão, eixo, nome, domínios e itens (texto e escala), faixas de enquadramento; `ativo` e se já foi usado               | nenhum (sem dado de pessoa)    |
| Aplicacoes   | `pessoa_id`, instrumento e versão, serviço, tipo (inicial/anual), data, situação (aberta/fechada), `corrige` (id anterior), profissional, registro, justificativa do enquadramento | pessoal: `pessoa_id`; sensível: respostas e justificativa |
| Respostas    | `aplicacao_id`, item, valor (0 a 3) ou "não se aplica"                                                                          | sensível                       |
| LigacoesPessoa | `avaliacao_id` (aba Avaliacoes), `pessoa_id`, quem confirmou e quando                                                         | pessoal                        |

Todas declaradas com `definirTabela` e registradas em "Preparar estrutura". O painel e o comparativo mostram iniciais, nunca o nome.

### Regras de negócio (com teste)

1. Instrumento depois da primeira aplicação não muda; qualquer alteração cria nova versão (ADR-007). Teste: editar instrumento usado é recusado.
2. Cada aplicação guarda a versão exata do instrumento usada; o comparativo só soma ciclos da **mesma versão** e avisa quando as versões diferem.
3. Resposta: inteiro de 0 a 3 (ou "não se aplica" quando o item permitir). Aplicação só fecha com todos os itens respondidos.
4. Escore do domínio = soma dos itens respondidos; total = soma dos domínios; itens "não se aplica" saem do cálculo e o escore é mostrado com o número de itens considerados.
5. Enquadramento = faixa do instrumento em que o total cai; fechar exige justificativa não vazia.
6. Aplicação **fechada não é editada**; a correção cria nova aplicação (`corrige` = id anterior) e a anterior fica visível no histórico.
7. Uma pessoa não tem duas aplicações abertas do mesmo instrumento ao mesmo tempo.
8. `pessoa_id` precisa existir, estar ativo e ser visível a quem avalia (`Autorizador`); senão a gravação é recusada.
9. Reavaliação anual vence 12 meses após a última aplicação fechada da pessoa naquele instrumento (mesma regra 9 do módulo).
10. Ligação das avaliações antigas: só quem tem `avaliacao.avaliar` no serviço da avaliação confirma; confirmar grava a linha em `LigacoesPessoa` e **não altera** a avaliação original. O comparativo passa a usar `pessoa_id` quando há ligação; sem ela, continua por iniciais + nascimento + sexo (regra 8 acima).
11. Auditoria: inclusão e alteração (colunas, nunca valores); `leitura` ao abrir uma aplicação ou o comparativo; fechamento e correção.
12. Nada é apagado: aplicação aberta desistida fica com `ativo = FALSE` e motivo.
13. Gravação com a versão lida (aviso se outra pessoa alterou).
14. Painel: agregados por instrumento, serviço e período, só com 5 pessoas ou mais (`numeroAgregado`).

Testes de acesso: técnico do serviço A não vê pessoa do serviço B; Conselho só vê o painel; Financeiro e Administração não veem nada; Diretoria vê tudo.

### Telas (entrega 2) — componentes de `src/ui/` já existentes

1. **Instrumentos** (`/avaliacao/instrumentos`, quem tem `avaliacao.avaliar`): lista por eixo com versão e situação; ação principal "Aplicar a uma pessoa". Vazio: "Nenhum instrumento cadastrado ainda."
2. **Aplicar instrumento** (`/avaliacao/aplicar/<instrumento>`): escolha da pessoa (lista só das visíveis; busca por nome; mostra iniciais depois de escolhida), um bloco por domínio com os itens e botões de 0 a 3 (rótulo sempre visível, teclado e celular em uma coluna). Botões "Salvar rascunho" e "Concluir e assinar". Erro mantém tudo o que foi digitado.
3. **Aplicação** (`/avaliacao/aplicacao/<id>`): escore por domínio e total, enquadramento e justificativa; "Corrigir" cria nova aplicação. Ação sem volta: **"Concluir e assinar"**, com confirmação que explica que depois só dá para corrigir criando nova aplicação.
4. **Comparativo da pessoa**: reaproveita o comparativo atual, com escore por ciclo (barras do componente de gráficos, título em forma de conclusão, ex.: "Escore total caiu 4 pontos"), "Ver os números" e aviso de versões diferentes.
5. **Ligar avaliações antigas** (`/avaliacao/ligar`): lista de avaliações sem ligação, com iniciais, serviço e data, e a pessoa sugerida; botão "Confirmar ligação". Sem permissão: "Você não avalia neste serviço."
Estados comuns: gravando ("Salvando…"), gravou ("Salvo"), erro (texto em português, sem perder o digitado), sem permissão.
Sugestão (não pedida): lembrete na lista de pessoas do serviço com reavaliação vencendo.

### Fica de fora

Instrumentos reais (aguardam material da Diretoria); editor de instrumentos pela tela (nesta fase, instrumentos entram como dados cadastrados pela equipe técnica do Elo); módulos de Educação e Saúde/CER; busca por avaliações (dado sensível); migração do questionário atual para o motor.

### Frentes

`regras e dados` (motor, abas, casos de uso, auditoria, testes) e `telas` (entrega 2 e 3). Sem `infraestrutura`.

### Critérios de pronto

- Entrega 1: testes do motor com o instrumento fictício (versão, escore, faixa, comparação).
- Entrega 2: na prévia, aplicar o instrumento fictício a uma pessoa fictícia, concluir, ver o comparativo e confirmar que corrigir cria nova aplicação.
- Entrega 3: ligar uma avaliação antiga e ver o comparativo passar a usar a pessoa do Cadastro Único.
- `npm run verificar` e `npm run build` verdes.

## Nome "Assistência Social", menu em família e cabeçalho uniforme (proposta #223)

Texto completo em `docs/especificacao-plataforma.md` (seção "Família Avaliações no menu e formulários uniformes") e ADR-037.
Neste app: o nome passa a ser **Assistência Social** em toda tela (id, rota `/avaliacao`, permissões e planilha não mudam); o
formulário de aplicação ganha a seção "Quem e quando" no leiaute da Saúde, com o nome da pessoa só na busca e as iniciais depois
de escolhida; `/avaliacao/nova` só ganha o título e a grade no bloco de identificação. A tela Instrumentos não muda.


## Banco de dados (ADR-042, entrega 10 da proposta #303)

**Exceção registrada:** vale a exceção da Diretoria (03/12/2026, issue #303): o desenho vem no próprio PR da entrega, o mais perto
possível das abas de hoje.

**Princípio:** uma tabela por aba de hoje (5), mesmas colunas e nomes, no schema `avaliacao_assistencia` (a planilha própria de hoje, que já
separava os dados sensíveis de atendidos das demais). Tabelas: `avaliacoes`, `instrumentos`, `aplicacoes`, `respostas`, `ligacoes_pessoa`. Muda só o tipo (`date`, `integer`) e entram chaves e valores
aceitos. Toda tabela tem `id`, `versao`, `ativo`, `criado_em/por`, `atualizado_em/por` e a posição de inclusão. O Elo lê, inclui e altera;
**não apaga** (o papel da aplicação não tem DELETE). Arquivo: `0012_avaliacao_educacao_saude.sql` (os três módulos na mesma migração).

**Dados pessoais e sensíveis** marcados no próprio banco: Iniciais, nascimento, sexo, prontuário, cuidador, profissional e registro (`sigilo: pessoal`); situação social, grau, barreiras, observações, evolução, justificativa e respostas (`sigilo: sensivel`).

**Valores aceitos conferidos pelo banco:** situação da aplicação (`aberta`/`fechada`) e demais listas fechadas da aba. **Chaves
estrangeiras** só dentro do schema: resposta → aplicação, aplicação que corrige → aplicação, ligação → avaliação. Sem chave para `pessoa_id` e `servico` (apontam para o Núcleo, conferidos pela aplicação).

As regras (quem vê, quem altera, fechar e corrigir, cálculo na leitura) **não mudaram** e continuam na camada de aplicação, com os
mesmos testes, agora sobre o banco (PGlite).

**Decisões tomadas sozinho** (custo se estiverem erradas):
1. Um schema por planilha de hoje. Custo: juntar ou separar depois exige migração.
2. Sem unicidade nova (instrumento por código e versão): a aplicação já confere. Custo: duplicata passaria se a regra falhar.
3. Produção: instituição com banco criado usa o módulo no Postgres; sem banco criado, segue na planilha, como hoje.
