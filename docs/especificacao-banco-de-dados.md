# Especificação · Migração do Google Planilhas para o banco de dados (Postgres)

Proposta #303 · ADR-042 · Atualizado em 02/12/2026 · Esta proposta é **só de planejamento**: nada é
construído antes de a Diretoria aprovar a ADR-042 e este plano.

## Objetivo e para quem

Trocar o armazenamento dos dados (Google Planilhas, ADR-011) por um banco Postgres no Neon, com o
site e as regras de negócio iguais para quem usa. Vale para todos os apps e perfis, e para quem
mantém o Elo (DevOps e a futura empresa Operadora).

Motivos: o limite de leituras do Google (erro passageiro de 23/11), o passo "Preparar estrutura" a cada
entrega, e o formato de planilha (aba e linha) que limita as consultas.

## O que a Diretoria já decidiu (02/12/2026)

- O Elo **ainda não está em uso em produção**: **não se migram dados** das planilhas; o banco começa
  vazio e as planilhas atuais são descartadas depois.
- A estrutura pode ser **redesenhada por inteiro** como banco relacional.
- A troca pode ser feita **de uma vez**, sem leitura dupla e sem manter o site no ar durante a troca.
- Continuam valendo: permissões pelo `Autorizador`, nada é apagado, gravação com a versão lida,
  auditoria só com colunas, preferência por dados no Brasil, análise de LGPD, demonstração e
  testes sem dados reais.

As perguntas 1 (onde ficam os dados), 2 (cópia extra) e 3 (como virar a chave) da conversa da issue
ficaram sem resposta direta. Valeu o que o comentário do Arquiteto anunciou: **1.1 (um projeto de
banco por instituição), 2.1 (cópia diária no Drive, 30 dias)**; a pergunta 3 perdeu o sentido com a
decisão acima (ver "Decisões tomadas sozinho").

## Decisões da Diretoria na issue (02/12/2026, depois da aprovação)

- **Entrega 0 feita**: conta no Neon criada, **região de São Paulo existe no plano gratuito** e foi a escolhida;
  `NEON_API_KEY` cadastrada na Netlify.
- **Sem cópia de segurança extra (opção 2.2)**: só o histórico de 6 horas do Neon. **Ficam retiradas** as regras 9
  (cópia diária no Drive) e 10 (Restaurar cópia), a tela "Restaurar cópia" e o aviso "cópia de segurança em dia";
  a entrega 3 encolhe. "Nenhum dado real antes da entrega 3" passa a ser **"nenhum dado real sem outra proteção"**.
  A Diretoria está ciente: erro descoberto depois de 6 horas não tem volta.
- Pergunta 1: opção 1.1 (um projeto por instituição), como já estava aqui.

## Conferências de 02/12/2026 (refazer na criação da conta)

| Item | Resultado |
| --- | --- |
| Processamento | 100 horas por projeto por mês |
| Armazenamento | 1 GB por projeto (20 GB somando todos) |
| Transferência | 5 GB por projeto por mês |
| Projetos | até 100 |
| Cartão | não pede; sem cobrança de excedente |
| Banco parado | "dorme" após 5 minutos; a primeira consulta depois é mais lenta |
| Cópia de segurança | histórico de 6 horas (até 1 GB) e 1 cópia manual por projeto |
| Região de São Paulo no plano gratuito | **Existe** (confirmado pela Diretoria na entrega 0, 02/12/2026) |

Frente ao uso do Elo: hoje há cerca de 130 tabelas declaradas, mas poucas linhas por instituição
(anexos e fotos ficam no Drive, não no banco). 1 GB por instituição deve sobrar por muito tempo; a
entrega 1 mede o tamanho com a demonstração completa e registra o número. O ponto de atenção é o
**processamento**, tratado na regra 12.

## Usuários e permissões

Nada muda para quem usa. Quem vê e quem altera continua decidido pelo `Autorizador` (perfis, escopos).
O que muda de quem administra:

| Quem | O que passa a fazer |
| --- | --- |
| Diretoria | Cria a conta no Neon (com e-mail da Operadora), confere a região, gera a chave de API e entrega ao DevOps como Secret (nunca por texto) |
| Administração da rede | Cria a instituição; o Elo cria o banco dela. Vê a situação do banco e da última cópia. Aplica migrações e restaura cópia |
| Administração da instituição | Não vê o banco. Vê apenas os avisos "cópia de segurança em dia" (regra 9) |
| Operadora | Administra a conta do Neon. **Nenhuma tela do Elo mostra dados de uma instituição à Operadora** (ADR-012) |

## Arquitetura resultante

```
Navegador ──► Camada de aplicação (Next.js, Netlify) ──► Postgres (Neon): 1 projeto por instituição
                       │                                  + 1 projeto da Operadora (cadastro da rede)
                       ├──► Google: login, e-mail, anexos e cópia diária no Drive da instituição
```

- `src/nucleo/banco/` (novo): conexão, migrações (`migracoes/*.sql`), leitura e gravação.
  Todos os módulos usam a mesma assinatura de hoje (`lerTabela`, `lerTabelas`, `inserir`, `atualizar`),
  com duas implementações, até o último módulo trocar.
- `src/nucleo/armazenamento/` mantém só o que o Drive ainda faz: `arquivos.ts`, `pastas.ts`,
  `leitura-de-anexo.ts`, `ids-previsiveis.ts`. `google-planilhas.ts`, `memoria.ts`, `tabela.ts` e
  `estrutura/preparar.ts` saem na entrega final.
- **Schema por módulo**: `nucleo`, `auditoria`, `orcamento`, `requisicoes`, `projetos`, `parcerias`,
  `comunicacao`, `conhecimento`, `avaliacao`, `educacao`, `saude`. Cada módulo escreve as próprias
  migrações em `src/modulos/<id>/banco/` (fronteira mantida: um módulo nunca importa outro; chaves
  estrangeiras entre módulos **não** existem, só para o Núcleo, como `pessoa_id`).
- **Papéis do banco**: um papel da aplicação com `SELECT`, `INSERT`, `UPDATE` e **sem `DELETE`**;
  na auditoria, só `INSERT` e `SELECT`; um papel de migração, usado só ao aplicar migrações.
- **Colunas de controle** continuam: `id`, `versao`, `ativo`, `criado_em/por`, `atualizado_em/por`,
  agora com tipos próprios (`timestamptz`, `integer`, `boolean`).
- **`sigilo` das colunas** continua declarado junto da tabela (comentário de coluna no SQL e metadado
  no código), porque a auditoria de leitura sensível (regra 8) depende dele.

## Regras de negócio (cada uma com teste)

1. **Nada é apagado**: o papel da aplicação não tem `DELETE`; um teste tenta apagar e falha. Registros
   são encerrados (`ativo = FALSE`, `fim`, `saida`).
2. **Gravação com a versão lida**: `UPDATE … WHERE id = ? AND versao = ?`; se nenhuma linha mudou,
   erro de conflito com a mesma mensagem de hoje. Teste com duas gravações simultâneas: só uma vale.
3. **Auditoria só com colunas**: continua `registrarAuditoria` com as colunas alteradas, nunca os
   valores; tabela `auditoria.eventos` só aceita inclusão; teste de que `UPDATE` e `DELETE` falham.
4. **Leitura individual de dado sensível** continua auditada (`acao: 'leitura'`).
5. **Toda leitura para usuário passa pelo `Autorizador`**, como hoje. Nenhuma consulta nova contorna
   o escopo; consultas que cruzam tabelas (junções) filtram pelo escopo do usuário no mesmo comando.
6. **Migrações**: cada arquivo SQL tem número e é aplicado uma vez, em ordem, dentro de uma
   transação; o banco guarda `nucleo.migracoes_aplicadas`. Migração aplicada nunca é editada; mudança
   nova é arquivo novo. Teste: aplicar todas num banco vazio e comparar com o esquema esperado.
7. **Site atrás do banco**: se o banco da instituição tem menos migrações que o código, o site mostra
   "O Elo está sendo atualizado. Tente de novo em alguns minutos." e a Administração da rede vê o botão
   "Atualizar banco". A rotina aplica as migrações pendentes sozinha.
8. **Banco de cada instituição**: ao cadastrar a instituição (ou informar o endereço do banco, no caso
   de banco já existente), o Elo cria o projeto no Neon pela API, aplica todas as migrações e grava o
   endereço de conexão **cifrado** (AES-256-GCM, `ELO_CHAVE_CREDENCIAIS`, ADR-028). O endereço nunca
   vai para tela, log, auditoria nem navegador. Falha no meio: nada fica pela metade (o cadastro mostra
   "Banco ainda não criado. Tentar de novo"), e criar de novo reaproveita o projeto já criado.
9. **Cópia diária**: a rotina exporta, uma vez por dia (madrugada), todas as tabelas da instituição
   para **um arquivo compactado no Drive dela** (pasta de cópias dentro da pasta da instituição,
   ADR-018), mantém os últimos 30 dias e **nunca apaga arquivo**: os mais antigos são marcados com o
   sufixo "-arquivado" e a instituição os remove, se quiser. Cada exportação é conferida (contagem de
   linhas por tabela gravada no próprio arquivo). Se falhar, a Administração da rede é avisada.
10. **Restaurar**: botão na área da rede, "Restaurar cópia", escolhe um dia e **substitui o banco da
    instituição** por aquele arquivo, depois de confirmar (ação sem volta; antes, o Elo faz uma cópia
    do estado atual). Teste: exportar, alterar, restaurar, conferir.
11. **Demonstração e testes**: `MODO_DEMONSTRACAO=1` ou sem credenciais usa PGlite com as mesmas
    migrações e os dados fictícios; as credenciais do Neon são ignoradas nesse modo. `planilhasDeTeste`
    é substituído por `bancoDeTeste` (mesmo papel, mesmo local `tests/apoio/`).
12. **Rotina e processamento**: a rotina do GitHub chama o Elo de 15 em 15 minutos de segunda a sexta,
    das 7h às 19h (Brasília), e de hora em hora nos outros horários. A rotina só acorda o banco de
    uma instituição se houver algo para ela fazer (consulta ao cadastro da rede com a "próxima tarefa
    prevista" por instituição). A entrega 1 mede as horas gastas em um mês de uso simulado.
13. **Nenhuma regra mora no banco**: restrições (`NOT NULL`, `UNIQUE`, `CHECK`, chave estrangeira)
    protegem a integridade, mas permissões, fluxos e cálculos continuam na camada de aplicação, com
    teste (regra 4 do `CLAUDE.md`). Nenhum gatilho ou função armazenada com regra de negócio.

## Redesenho dos dados (o que muda de forma)

| Hoje (planilha) | Passa a ser (banco) |
| --- | --- |
| Texto livre para data, dinheiro, sim/não | `date`, `numeric(14,2)`, `boolean` |
| Referência por `id` em texto, sem conferência | Chave estrangeira dentro do mesmo schema; `pessoa_id` do Núcleo sem chave estrangeira entre schemas de módulo |
| Listas em coluna única (JSON em célula) | Tabela filha, ou `jsonb` só para dado sem consulta (anexos, respostas de formulário) |
| Uma aba por conceito, 7 planilhas | Um schema por módulo, uma tabela por conceito |
| `Preparar estrutura` | Migrações SQL |
| Número da linha para gravar | Chave primária e `versao` |
| Planilha sensível separada (avaliação) | Schema separado com revisão de acesso na camada de aplicação |

O desenho tabela a tabela fica para a especificação de cada módulo: cada módulo ganha uma seção
"Banco de dados" na sua `especificacao.md`, escrita **antes** da sua entrega e aprovada pela Diretoria
no PR de especificação daquela entrega. O Desenvolvedor não redesenha dados sem essa seção.

**Exceção do Núcleo (decisão da Diretoria de 03/12/2026, #303):** para a entrega 2 (Núcleo), a seção
"Banco de dados" **não precisa ser aprovada antes**. O Desenvolvedor desenha as tabelas do Núcleo o mais
perto possível das abas de hoje (mesmas colunas e nomes, com tipos próprios do banco, chaves e `sigilo`),
escreve a seção "Banco de dados" do Núcleo na especificação **no próprio PR da entrega 2** e traz no texto
do PR um resumo em português simples, tabela por tabela, para a Diretoria conferir antes de aprovar.
Para os demais módulos (entregas 4 a 10), a regra acima continua valendo.

## Ordem da migração

Núcleo primeiro (todos dependem dele); depois os módulos do menor para o maior risco:

| # | Entrega | Tamanho | Observação |
| --- | --- | --- | --- |
| 0 | **Contas e verificações** (sem código): conta no Neon, região, chave de API, tamanho do plano, projeto de teste descartável | P | Diretoria e DevOps. Se a região de São Paulo não existir no plano gratuito, a Diretoria decide antes da entrega 1 |
| 1 | **Base do banco**: `src/nucleo/banco/`, migrações, papéis, PGlite, `bancoDeTeste`, conexão cifrada, medições de latência, tamanho e processamento | G | Duas implementações atrás de `lerTabela`/`inserir`/`atualizar` |
| 2 | **Núcleo**: organização, pessoas, vínculos, acessos, áreas, serviços, feriados, credenciais, auditoria | G | Autorizador e Cadastro Único passam a ler do banco |
| 3 | **Rede e cópia**: cadastro de instituições no banco da Operadora, criação do banco por instituição, "Atualizar banco", cópia diária no Drive, "Restaurar cópia", rotina por horário | G | Só depois dela uma instituição pode usar o banco |
| 4 | Conhecimento | M | Poucas tabelas, sem dado sensível |
| 5 | Parcerias | M | |
| 6 | Requisições | M | Veículos, espaços, aprovação |
| 7 | Comunicação | G | Credenciais, publicações, resultados |
| 8 | Projetos | G | |
| 9 | Orçamento | G | É o maior módulo (plano de contas, rateio, folha) |
| 10 | Avaliação, Educação e Saúde | G | Dados sensíveis (iniciais, nascimento, sexo); schema próprio; testes de quem vê e quem altera revisados um a um |
| 11 | **Limpeza e documentos**: remover código de planilha de dados, atualizar manual, guia de adesão, termo, transferência da Operadora, especificação da rede | M | Fecha a proposta |

P = até um dia de trabalho do agente; M = alguns dias; G = uma semana ou mais (e, se necessário, dividida
em duas). Estimativas do Arquiteto, sem medição; a entrega 1 refaz a conta com o que medir.

Entre as entregas, o site continua funcionando: cada módulo troca no merge da sua entrega e a
publicação oficial segue a agenda semanal (ADR-019). Sem dados reais em produção, não há risco de
perda; **não há dados de cliente real até a entrega 3 ficar pronta**, para a cópia diária existir
antes do primeiro dado de verdade.

Cada entrega de módulo (4 a 10) tem sempre o mesmo fecho: a seção "Banco de dados" do módulo, as
migrações, os testes de permissão e de conflito, os dados fictícios da demonstração e a remoção das
abas dele de `definirTabela`/`Preparar estrutura`.

## O que muda na camada de armazenamento e nos apps

- `tabela.ts` (362 linhas) e `google-planilhas.ts` saem; ficam `lerTabela(s)`, `inserir`,
  `inserirVarios`, `atualizar`, `atualizarVarios` com a **mesma assinatura** e o mesmo contrato de erro
  (`ErroConflito`, `ErroNaoEncontrado`), para as cerca de 250 pontos de uso não serem reescritos de
  uma vez.
- `definirTabela` (129 usos) é substituída por declaração de tabela do banco (colunas com tipo,
  `sigilo`, chaves). Cada módulo troca as suas na sua entrega.
- `estrutura/preparar.ts` e a tela "Estrutura" viram "Banco" (situação, migrações, cópia).
- `ArmazenamentoMemoria` e `planilhasDeTeste` saem; entra `bancoDeTeste`.
- A lista `PLANILHAS` e os IDs de planilha no cadastro da instituição saem; fica o link da pasta
  (anexos e cópia).
- Dependências novas (decisão do Arquiteto): driver do Neon para funções sem estado
  (`@neondatabase/serverless`), `drizzle-orm` e `drizzle-kit` (esquema e consultas tipadas; as
  migrações continuam sendo SQL puro versionado), `@electric-sql/pglite` (demonstração e testes).

## Infraestrutura e chaves (só os nomes)

| Onde | Nome | Para quê | Quem cria |
| --- | --- | --- | --- |
| Netlify | `NEON_API_KEY` | Criar o projeto de cada instituição nova | Diretoria gera no Neon; DevOps cadastra |
| Netlify | `BANCO_REDE_URL` | Conexão do banco da Operadora (cadastro da rede) | DevOps, ao criar o projeto da rede |
| Netlify | `ELO_CHAVE_CREDENCIAIS` | **Já existe** (ADR-028); passa a cifrar também as conexões | — |
| Netlify | `NEON_REGIAO` | Região dos projetos novos (`aws-sa-east-1`) | DevOps |
| GitHub | `ROTINA_URL`, `ROTINA_TOKEN` | **Já existem**; a rotina muda de horário | — |
| Netlify e GitHub | (retirar) `PLANILHAS`, IDs de planilha | Saem na entrega 11 | DevOps |

`NEON_API_KEY` e `BANCO_REDE_URL` entram em `.github/chaves.json` com vencimento, e o roteiro
`docs/transferencia-operadora.md` ganha um passo para a conta do Neon (transferir o projeto para a
empresa, depois revogar a chave antiga). As **prévias de PR não recebem nenhuma chave nova**
(demonstração com PGlite).

## Telas (Rede)

Só a área da Administração da rede muda; as demais telas não mudam.

- **Quem usa e o quê**: Administração da rede confere se cada instituição está com banco criado,
  migrações em dia e cópia de ontem feita. Caminho mais curto: abrir a instituição (1 clique), ver
  a situação; ação em 1 clique.
- **Primeira dobra**: faixa de situação com o que pede ação ("Banco ainda não criado", "Atualizar banco",
  "Última cópia há mais de 2 dias"); ação principal conforme o caso.
- **Componentes**: os de `src/ui/` já usados na tela de Estrutura da rede (faixa de aviso, tabela,
  botão, confirmação). Nenhuma peça nova no Núcleo.
- **Estados**: sem banco (botão "Criar banco"); criando ("Criando o banco… pode levar alguns minutos",
  botão desativado); em dia; migração pendente ("Atualizar banco"); erro ("Não foi possível criar o
  banco. Nada foi alterado. Tente de novo."); sem permissão ("Só a Administração da rede vê esta
  página.").
- **Ação sem volta**: "Restaurar cópia". A confirmação diz: "O banco desta instituição será
  substituído pela cópia de [dia]. Uma cópia do estado de agora é guardada antes. Continuar?".
- **Celular e teclado**: lista em cartões em largura de celular; botões na ordem de leitura.
- **Sugestão de melhoria** (a Diretoria decide): mostrar, na tela da instituição, o **tamanho do banco
  e as horas de processamento do mês**, para antecipar o limite do plano gratuito.

## Riscos

| Risco | O que acontece | Como reduzir |
| --- | --- | --- |
| Região de São Paulo indisponível no plano gratuito | Dados em repouso fora do Brasil | Verificar na entrega 0; decisão da Diretoria (EUA ou plano pago) |
| Horas de processamento estouram (rotina acorda tudo) | Banco deixa de responder no fim do mês | Regra 12; medição na entrega 1; plano pago por projeto se preciso |
| Cópia de 6 horas do Neon | Erro descoberto tarde não tem volta | Regra 9 e 10; sem dado real antes da entrega 3 |
| Latência EUA ↔ São Paulo | Telas lentas | Poucas consultas por tela, junções; medir; função em São Paulo só no plano pago da Netlify |
| PGlite não cabe na função da Netlify | Prévia e demonstração quebram | Plano B: implementação em memória só para a demonstração |
| Dois armazenamentos ao mesmo tempo durante as entregas | Complexidade e erro de regra | Mesma assinatura; cada módulo troca inteiro numa entrega; testes de permissão rodam nos dois |
| Operadora passa a custodiar dados | Mudança de responsabilidade perante a LGPD e o termo | Atualizar termo e guia (entrega 11, mas **antes** de dado real); revisão do jurídico |
| Falha no meio da criação do banco | Instituição sem banco | Regra 8: recomeça sem duplicar |

## Fica de fora

- Migração de dados das planilhas (decisão da Diretoria).
- Leitura dupla e janela de virada.
- Mudar a hospedagem da Netlify ou o login do Google.
- Mover anexos e fotos do Drive para o banco ou para outro armazenamento de arquivos.
- Funções armazenadas, gatilhos e segurança por linha (RLS) do Postgres: a regra continua na camada de
  aplicação.
- Relatórios feitos direto no banco por pessoas de fora do Elo.

## Frentes

- `infraestrutura`: conta e projetos no Neon, Secrets, rotina, cópia diária, prévias e demonstração.
- `regras e dados`: camada de banco, migrações, módulos, auditoria, testes de permissão e conflito.
- `telas`: só a área da rede (entrega 3) e os avisos de "O Elo está sendo atualizado".

## Critérios de pronto (como a Diretoria confere)

- **Este plano**: a Diretoria aprova a ADR-042 e a ordem das entregas, e responde aos itens
  "Decisões tomadas sozinho" que quiser mudar.
- **Entrega 1 (prévia)**: a demonstração abre e funciona igual a antes, agora sobre PGlite.
- **Entrega 2**: login, acessos e Cadastro de Pessoas funcionam na prévia; um relatório de testes
  mostra "quem vê e quem altera" iguais aos de hoje.
- **Entrega 3**: na área da rede, "Criar banco" cria o banco de uma instituição de teste, a cópia aparece
  no Drive e "Restaurar cópia" devolve o estado do dia escolhido.
- **Entregas 4 a 10**: cada app, na prévia, faz o fluxo da sua especificação sem diferença visível.
- **Entrega 11**: nenhuma menção a "Preparar estrutura" ou planilha de dados no manual; termo e
  guia atualizados.

## Decisões tomadas sozinho (com o custo se estiverem erradas)

1. **Um projeto por instituição** (opção 1.1, não respondida). Se a Diretoria preferir banco único,
   muda a entrega 3 e a ADR (separação por instituição passa a ser feita pelo Elo). Custo: um
   desenho de isolamento a refazer, sem dados perdidos.
2. **Cópia diária no Drive, 30 dias** (opção 2.1, não respondida). Se preferir o plano pago do
   Neon, a regra 9 e 10 são trocadas; custo em dinheiro estimado de US$ 15 por mês por banco.
3. **Nenhum dado real antes da entrega 3.** Se a Diretoria quiser começar a usar antes, a entrega 3
   precisa subir de ordem.
4. **Rotina mais espaçada fora do horário comercial** (regra 12). Se estiver errada, publicações e
   e-mails agendados fora do horário podem atrasar até 1 hora. Alternativa: plano pago do Neon.
5. **Drizzle e PGlite** como ferramentas. Se um dos dois não servir, troca-se por consulta direta ou
   por implementação em memória; custo: uma entrega de ajuste.
6. **Sem RLS e sem gatilhos**: a regra 4 do `CLAUDE.md` continua valendo. Se a Diretoria quiser
   segurança por linha no banco como segunda trava, é uma ADR e uma entrega a mais.
7. **Entregas por módulo** em vez de uma troca única de todos os módulos, para manter cada PR
   conferível na prévia. A troca de uma vez só (como a Diretoria permitiu) continua possível, mas
   gera um PR enorme e difícil de conferir.
8. **Cada módulo especifica o seu desenho de tabelas** na sua própria especificação, antes da
   entrega (e não aqui), para a Diretoria aprovar o redesenho de cada app com o que ele guarda.

## Banco de dados do Núcleo (entrega 2 · escrita junto do código, pela exceção de 03/12/2026)

**Exceção registrada:** a Diretoria dispensou, só para o Núcleo, a aprovação do desenho antes da construção
(decisão de 03/12/2026, #303). Este desenho é conferido no PR da entrega 2.

**Princípio:** uma tabela por aba de hoje, com as **mesmas colunas e nomes** (em minúsculas, com "_"), no
schema `nucleo` (e `auditoria.eventos`). Muda só o tipo: `date`, `boolean`, `integer`, `timestamptz`. Toda tabela
de registros tem `id` (texto, chave primária), `versao`, `ativo`, `criado_em/por`, `atualizado_em/por` e `ordem`
(posição de inclusão, para listar na ordem em que foi gravado). A aplicação lê, inclui e altera; **não apaga**.
Os arquivos estão em `src/nucleo/banco/migracoes/0002_nucleo.sql`.

| Tabela (aba de hoje) | Guarda | Chaves e restrições | Sigilo |
| --- | --- | --- | --- |
| `nucleo.unidades` (Unidades) | Unidades da instituição | `codigo` único | — |
| `nucleo.areas` (Areas) | Áreas de atuação | `codigo` único | — |
| `nucleo.servicos` (Servicos) | Serviços, com unidade, área, vagas, início e fim | `codigo` único; `eixo` só aceita os três eixos (campo antigo, vazio) | — |
| `nucleo.pessoas` (Pessoas) | Cadastro Único | — | `data_nascimento`, `cpf`, `nis`, `telefone`, `bairro`, `uf`, `cep`: pessoal |
| `nucleo.papeis` (Papeis) | Papéis da pessoa (atendido, familiar…) | `pessoa_id` → `pessoas.id`; `papel` só aceita os seis papéis | — |
| `nucleo.vinculos_familiares` | Parentesco entre duas pessoas | `pessoa_id` e `relacionado_id` → `pessoas.id` | — |
| `nucleo.vinculos_servico` | Entrada e saída da pessoa num serviço | `pessoa_id` → `pessoas.id`; `servico` guarda o código | — |
| `nucleo.usuarios` (Usuarios) | E-mails que entram no Elo | — | — |
| `nucleo.perfis` (Perfis) | Perfis de acesso | `codigo` único | — |
| `nucleo.perfil_permissoes` | Permissões de cada perfil | — | — |
| `nucleo.atribuicoes` (Atribuicoes) | Quem tem qual perfil e em que escopo | `escopo_tipo` só aceita global, unidade, área, serviço | — |
| `nucleo.encarregados` | Encarregado de dados (LGPD) | `tipo` só aceita física ou jurídica | `documento`: pessoal |
| `nucleo.credenciais` | Conexões a serviços externos (cifradas) | `servico` e `situacao` com valores fixos | `valor_cifrado`: sensível; `conectado_por`: pessoal |
| `nucleo.feriados` (Feriados) | Dias que não contam como úteis | `data` é `date` | — |
| `auditoria.eventos` (Registros) | Auditoria: quem, quando, o quê (só colunas, nunca valores) | Só inclusão e leitura; `detalhes` em `jsonb` | — |

**Como a aplicação usa:** `ArmazenamentoNucleoBanco` (`src/nucleo/banco/armazenamento-banco.ts`) é uma
implementação do contrato `Armazenamento`: `lerTabela`, `inserir`, `atualizar` e o `Autorizador` não mudam. A
gravação confere a versão no próprio comando do banco, então duas gravações com a mesma versão nunca se
sobrepõem. Os módulos continuam nas planilhas até a entrega deles (`ArmazenamentoHibrido`).

**Onde já vale (entrega 2):** demonstração e prévias de Pull Request (PGlite) e testes. **Produção** continua com as
planilhas do Núcleo até a entrega 3, que cria e liga o banco de cada instituição. Não há dado real no banco.

**Decisões do desenho** (tomadas sozinho; custo se estiverem erradas):
1. `id` continua **texto** (não `uuid`), porque a demonstração usa ids previsíveis. Trocar depois exige migração.
2. Referência a unidade, área, serviço e perfil continua pelo **código** (como na planilha) e **sem chave
   estrangeira**: os dados atuais do Elo permitem escopo livre e perfis desativados. Só `pessoa_id` tem chave
   estrangeira. Se a Diretoria quiser conferência total, é uma migração nova.
3. `credenciais.vence_em` e `conectado_em` continuam texto (formato livre de hoje); `servicos.vagas` é inteiro.
4. `codigo` é **único** em unidades, áreas, serviços e perfis (inclusive os desativados); a camada de aplicação
   já recusava repetição.

## Entrega 3 · Rede e banco de cada instituição (3 de 12)

**O que entra (sem a cópia diária e o "Restaurar cópia", retirados pela Diretoria em 02/12/2026):**

- **Cadastro da rede no banco da Operadora** (`src/nucleo/banco/migracoes-rede/0001_rede.sql`): `rede.instituicoes`
  (as mesmas colunas da aba de hoje, mais `banco_projeto` e `banco_conexao`), `rede.administradores` e a auditoria da rede
  (`auditoria.eventos`, só inclusão). Liga-se com `BANCO_REDE_URL` (e `BANCO_REDE_MIGRACAO_URL` para aplicar migrações);
  sem `BANCO_REDE_URL`, a rede segue na planilha da rede, como antes.
- **Criar banco** (área da rede, "Conferir" na instituição): cria o projeto no Neon (`elo-<código>`, região `NEON_REGIAO`,
  padrão `aws-sa-east-1`), aplica as migrações, cria o papel `elo_app` (sem DELETE) e guarda o endereço de conexão **cifrado**
  (AES-256-GCM, amarrado ao código da instituição) em `banco_conexao`. O identificador do projeto é guardado assim que existe:
  falha no meio não deixa nada pela metade e criar de novo reaproveita o projeto, sem repetir migração nem trocar a senha.
- **Atualizar banco**: aplica as migrações pendentes. **Site atrás do banco** (regra 7): instituição com banco criado e
  migração pendente mostra "O Elo está sendo atualizado. Tente de novo em alguns minutos."
- **Instituição com banco criado** passa a ter o Núcleo no Postgres (módulos ainda nas planilhas, `ArmazenamentoHibrido`);
  sem banco criado, tudo segue nas planilhas, como hoje.
- **Rotina** (regra 12): a cada 15 minutos de segunda a sexta, das 7h às 19h (Brasília), e de hora em hora nos outros horários.
  **Pendente para o DevOps**: o agente não tem permissão para alterar arquivos em `.github/workflows/`; em `rotina.yml`, trocar o
  agendamento por `'*/15 10-21 * * 1-5'`, `'0 0-9,22-23 * * 1-5'` e `'0 * * * 0,6'` (horário UTC).

**Fica para depois:** "só acordar o banco que tem tarefa" (consulta de "próxima tarefa prevista" no cadastro da rede) e a
medição de horas de processamento; entram quando houver uso real. Na demonstração, "Criar banco" faz o caminho inteiro em
PGlite (sem conta no Neon), mas as telas da demonstração continuam com o próprio banco de demonstração.

## Entrega 11 · Limpeza do caminho de planilha (11 de 12)

Feita em 06/12/2026. O que mudou:

- **Produção**: instituição sem banco criado não abre ("Banco ainda não criado"); a rede exige `BANCO_REDE_URL`.
  `google-planilhas.ts`, o armazenamento híbrido nas telas e a criação de planilhas pela rede saíram.
- **Demonstração**: tudo em PGlite (a rede também), sem armazenamento em memória.
- **Rede**: "Conferir" e "Aplicar atualização" trabalham sobre o banco e a pasta de anexos (ver `docs/especificacao-rede.md`).
- **Administração**: a tela "Estrutura das planilhas" virou "Atualização do Elo" (grava perfis, permissões e configuração inicial).
- **Documentos**: guia de adesão, termo, transferência da Operadora, especificação da rede e ADRs 011 e 042.

**Fica para a entrega 12** (só código e testes, sem mudança visível): retirar `ArmazenamentoMemoria`, `ArmazenamentoHibrido`,
`garantirAbas` e `tabela.ts` do contrato (os testes ainda usam a memória), trocar `definirTabela`/`planilha`/`aba` pelos
nomes do banco e retirar as variáveis `PLANILHAS` e `INSTITUICOES` da configuração.

## Entrega 12 · Limpeza interna: retirar a memória, o híbrido e os nomes de planilha (proposta #343, ADR-045)

Especificada em 08/12/2026. A parte 1 da entrega 12 (variáveis antigas, PR #340) já entrou e a #303 foi
encerrada; esta limpeza tem proposta própria, **sem prazo e feita em partes**. **Nada muda para quem usa
o Elo**: nenhuma tela, texto, permissão ou dado muda. É só código e testes (frente `regras e dados`).

### Objetivo e para quem

Ter uma única forma de guardar dados no código (o Postgres, via `ArmazenamentoBanco`) e testes que rodam
no mesmo banco da produção (PGlite). Quem ganha: os agentes Desenvolvedor e DevOps. A Diretoria só confere
que `npm run verificar` e `npm run build` seguem verdes e que a prévia se comporta como antes.

### Situação de hoje (conferida no código em 08/12/2026)

- `src/nucleo/armazenamento/memoria.ts` (`ArmazenamentoMemoria`) é usado por 24 arquivos, quase todos testes.
- `ArmazenamentoHibrido` (em `src/nucleo/banco/armazenamento-banco.ts`) só serve a `tests/apoio/planilhas-teste.ts`
  e a testes que o chamam.
- `garantirAbas` existe no contrato, na memória, no híbrido e no banco (onde devolve lista vazia); o único
  chamador de produção é `prepararEstrutura` (`src/nucleo/estrutura/preparar.ts`).
- `prepararEstrutura` aparece em 75 arquivos (a maioria testes que montam o Núcleo em memória).
- `tabela.ts` mora em `src/nucleo/armazenamento/` e é importado por cerca de 318 arquivos; ele guarda
  `definirTabela`, os campos zod, `TabelaLida`, `inserir`, `atualizar` e a interface `Planilhas`.
- Os nomes `planilha` e `aba` aparecem em centenas de arquivos (definição de tabela, contrato, `idDe`).

### Regras (cada uma verificável)

1. **Testes só com PGlite.** Nenhum teste importa `ArmazenamentoMemoria` ou `ArmazenamentoHibrido`.
   `tests/apoio/planilhas-teste.ts` passa a montar o Núcleo e os módulos num PGlite com as migrações reais
   (como `tests/apoio/banco-teste.ts` já faz), com a mesma assinatura que os testes usam hoje, para a troca
   ser mecânica. Dado fictício e `popularDadosFicticios` continuam iguais.
2. **Cada teste isolado e rápido.** Um PGlite novo por arquivo de teste (ou por `beforeEach` quando o teste
   escreve). Se a suíte inteira ficar mais de 2 vezes mais lenta que hoje, o Desenvolvedor reaproveita um
   banco por arquivo e limpa as tabelas entre testes; não pode afrouxar teste para ganhar tempo.
3. **`garantirAbas`, `listarAbas` e `ErroEstruturaAusente` saem do contrato** quando não restar chamador.
   `prepararEstrutura` deixa de criar estrutura (as migrações já fazem) e fica só com a configuração
   inicial (perfis, permissões, unidades, áreas, feriados), mantendo "nunca apaga nem altera o que já existe".
4. **`memoria.ts` e `ArmazenamentoHibrido` são apagados** no fim da última parte de testes.
5. **O que a plataforma faz em produção e na demonstração não muda**: `npm run build` verde, e os testes
   existentes (inclusive quem vê e quem altera) continuam passando sem afrouxar nenhuma conferência.
6. **Cada parte é um PR pequeno**, que passa `verificar` e `build` sozinho; nenhuma parte deixa o repositório
   num meio-termo que não compila.
7. Proibido apagar teste para o PR passar. Teste que dependia de comportamento só da memória (por exemplo,
   número de linha ou aba ausente) é reescrito para o comportamento equivalente do banco ou removido com
   justificativa escrita no PR.

### Partes (ordem de construção, uma sub-issue por parte quando a Diretoria mandar construir)

| Parte | O que entra | Pronta quando |
| --- | --- | --- |
| 1. Testes do Núcleo | `tests/nucleo/*` e `tests/apoio/*` em PGlite; `planilhasDeTeste` passa a usar o banco | Nenhum arquivo de `tests/nucleo` e `tests/apoio` cita a memória ou o híbrido |
| 2. Testes da plataforma | `tests/plataforma/*`, `tests/fluxo/*`, `tests/capacidades/*` | Idem para essas pastas |
| 3. Testes dos módulos | `src/modulos/*/testes/*`, um módulo por PR (orçamento tem 31 arquivos: divide em mais de um PR); só a pasta de testes do módulo | Nenhum teste de módulo cita a memória ou o híbrido |
| 4. Retirar a memória e o contrato de planilha | Apagar `memoria.ts` e `ArmazenamentoHibrido`; tirar `garantirAbas`, `listarAbas`, `ErroEstruturaAusente`; enxugar `prepararEstrutura` | `grep -rn "ArmazenamentoMemoria\|ArmazenamentoHibrido\|garantirAbas" src tests` não acha nada |
| 5. Nomes do banco | Troca de nomes (abaixo) | Nenhum nome da época das planilhas fora de comentário histórico e dos documentos internos |

As partes 1 a 3 só mexem em testes e apoios de teste. A parte 3 mexe na pasta de testes de cada módulo, o que
a regra 2 do `CLAUDE.md` só permite com pedido explícito: **este PR de especificação, depois de aprovado,
é esse pedido** para as partes 1 a 5.

### Nomes (parte 5): o que entra e o que fica para depois

**Entra, em renomeação mecânica sem mudar comportamento** (decisão do Arquiteto; custo se errada abaixo):

| Hoje | Passa a ser |
| --- | --- |
| `src/nucleo/armazenamento/tabela.ts` | `src/nucleo/dados/tabela.ts` (sai da pasta do contrato de armazenamento) |
| `definirTabela` | mantém (já é nome de banco) |
| campo `planilha` da definição | `schema` (o schema Postgres onde a tabela mora). **Decisão da Diretoria, 15/12/2026:** não `esquema`, que já é o campo zod das colunas e continua como está |
| campo `aba` da definição | `tabela` (nome da tabela no schema) |
| interface `Planilhas` (com `idDe`) | `Dados` (sem `idDe`, que só traduzia chave em id de planilha) |
| `tests/apoio/planilhas-teste.ts`, `planilhasDeTeste` | `tests/apoio/dados-teste.ts`, `dadosDeTeste` |

Regras: a renomeação é feita por ferramenta (busca e troca conferida por `tsc`), um PR por pasta grande
(Núcleo, plataforma, cada módulo); o PR que muda o nome não muda mais nada. Antes de começar a parte 5, o
Desenvolvedor lista no PR os nomes exatos que vai trocar; o que não bater com a tabela acima não é trocado.

**Fica de fora** (não entra nesta proposta):

- Mudar o contrato do armazenamento de "aba e número de linha" para "tabela e id" (reescrita de
  `ArmazenamentoBanco`, que hoje ainda traduz o número da linha). É uma mudança de desenho, não limpeza;
  se a Diretoria quiser, vira proposta própria.
- Qualquer mudança de tela, de texto, de permissão, de coluna ou de migração SQL.
- A remoção de menções a planilha em documentos históricos (ADRs antigas, especificações de entrega já feitas).

### Telas

Nenhuma tela muda. Não há texto novo, formulário, gráfico nem estado a descrever.

### Frentes

`regras e dados` (testes e armazenamento). Sem `telas` e sem `infraestrutura`.

### Decisões tomadas sozinho (com o custo se estiverem erradas)

1. **Os nomes entram, na parte 5, e por último.** Se a Diretoria preferir deixar para depois, basta cortar a
   parte 5; as partes 1 a 4 não dependem dela. Custo: nenhum, só o PR a menos.
2. **`planilha`→`esquema`, `aba`→`tabela`, `Planilhas`→`Dados`, pasta `src/nucleo/dados/`.** Escolha de nomes
   do Arquiteto. Se errada, o custo é uma segunda renomeação mecânica (um PR por pasta).
3. **A especificação pede, uma vez, a mexida nas pastas de testes dos módulos** (regra 2 do `CLAUDE.md`),
   para não precisar de um pedido por módulo. Se errada, a Diretoria pede "Request changes" neste PR.
4. **Contrato "tabela e id" fica de fora.** Se a Diretoria queria isso junto, a proposta cresce de limpeza
   para redesenho e precisa de nova especificação.
5. **Um PGlite por arquivo de teste** como ponto de partida. Se a suíte ficar lenta, vale a regra 2.

### Critérios de pronto (como a Diretoria confere)

Em cada PR de parte: a descrição mostra o antes e o depois da contagem de arquivos que citam a memória; o
quadro de verificações do PR fica verde (`verificar` e `build`); a prévia abre e navega como antes. Na
última parte: a busca da parte 4 não acha nada e `docs/especificacao-banco-de-dados.md` marca a entrega 12 como concluída.
