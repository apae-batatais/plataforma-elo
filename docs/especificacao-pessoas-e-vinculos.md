# Especificação · Cadastro de pessoa e vínculo com serviço (issue #198)

Especificada em 18 de novembro de 2026 · Decisão de arquitetura: ADR-035 · App: Núcleo (plataforma)

## Objetivo e para quem

Hoje `/nucleo/pessoas` só lista. Não há como cadastrar uma pessoa nem ligá-la a um serviço, e por
isso Saúde (#68) e Educação (#163) não encontram quem avaliar. Esta entrega dá ao Cadastro Único
as quatro ações que faltam: **cadastrar pessoa**, **corrigir dados**, **vincular a serviço** e
**encerrar vínculo**. Quem usa: a Coordenação de serviço (no seu escopo) e a Diretoria (toda a
instituição).

## Usuários e permissões

| Quem | O que pode | Permissão |
| --- | --- | --- |
| Diretoria | Cadastrar, corrigir, vincular e encerrar em qualquer serviço | `core.pessoas.editar` e `core.vinculos.editar` globais (concedidas por esta entrega) |
| Coordenação de serviço | O mesmo, só nos serviços do seu escopo | as duas já existem no perfil |
| Técnico avaliador, Leitura, Financeiro, Administração | Só veem (se o perfil já permite); sem botões de gravação | — |

- **Cadastrar pessoa**: `core.pessoas.editar` em algum escopo. Se vincular na mesma hora, também
  `core.vinculos.editar` naquele serviço.
- **Corrigir dados**: `Autorizador.podeEditarPessoa` (vê a pessoa e tem `core.pessoas.editar`).
- **Vincular e encerrar**: `core.vinculos.editar` **no serviço do vínculo** (global, da unidade, da
  área ou do serviço) e a pessoa visível para quem faz (`podeVerPessoa`).
- Pessoa recém-cadastrada e ainda sem vínculo fica visível para quem a cadastrou (regra que já existe
  em `podeVerPessoa`) e para a Diretoria; some da lista de quem coordena outro serviço.

## Entidades

Nenhuma aba nova; nada muda nas colunas e no `sigilo` de `Pessoas`, `Papeis` e `VinculosServico`.

- **`Pessoas`**: `nome` (obrigatório), `nome_social`, `data_nascimento`, `cpf`, `nis`, `e-mail`,
  `telefone`, `cidade`, `bairro`. CPF e NIS gravados só com dígitos.
- **`Papeis`**: ao cadastrar, nasce um papel `atendido` (início hoje) quando a pessoa é vinculada a
  serviço, ou o papel que quem cadastra escolher (os de `PAPEIS`).
- **`VinculosServico`**: `pessoa_id`, `servico` (código), `entrada`, `saida`, `motivo_saida`.
- **Evento** (`src/nucleo/eventos/catalogo.ts`): `servicoId` (uuid) passa a `servico` (código) e os
  ids viram texto, porque é assim que as planilhas guardam. Mudança no Núcleo pedida por esta proposta.

## Regras de negócio (com teste)

1. **Quem cadastra**: sem `core.pessoas.editar` em algum escopo, o cadastro é recusado
   (teste: Diretoria e Coordenação podem; Técnico avaliador, Leitura e Administração não).
2. **Dados mínimos**: nome com pelo menos 2 letras. CPF, se informado, precisa ter os dígitos
   verificadores corretos (reaproveita `cpfValido`); NIS, se informado, 11 dígitos; e-mail e data
   de nascimento (não futura), se informados, válidos. Mensagem diz o campo e o que fazer.
3. **Sem duplicar**: CPF igual ao de uma pessoa ativa recusa o cadastro. Nome (sem acento e sem
   diferença de maiúscula) + data de nascimento iguais a de uma pessoa ativa **avisam** e só
   gravam se a pessoa confirmar "É outra pessoa". A conferência olha o cadastro inteiro (ADR-035).
   Se a pessoa que já existe é visível para quem cadastra, a tela oferece "Vincular esta pessoa";
   se não é, a mensagem é só "Esta pessoa já está no cadastro da instituição. Peça à Diretoria para
   vinculá-la ao seu serviço." (nunca nome nem serviço dela).
4. **Cadastrar grava** a pessoa e, se foi escolhido serviço, o papel `atendido` e o vínculo, e
   audita `inclusao` em `Pessoas` (colunas preenchidas, sem valores), `Papeis` e `VinculosServico`.
   Se a gravação do vínculo falha depois de gravar a pessoa, a tela diz que a pessoa foi cadastrada
   e o vínculo não, e a pessoa pode ser vinculada em seguida (ela aparece para quem cadastrou).
5. **Corrigir dados** usa a versão lida (conflito: "Os dados mudaram enquanto você editava…") e audita
   `alteracao` só com os nomes das colunas mudadas. Não troca CPF por outro já usado.
6. **Vincular**: serviço precisa existir e estar ativo, e estar no escopo de quem grava; a pessoa
   não pode ter outro vínculo ativo (sem `saida`) no mesmo serviço; `entrada` padrão é hoje, aceita
   data passada (para lançar quem já é atendido) e recusa data futura. Audita `inclusao` e devolve o
   evento `PessoaVinculadaAServico`.
7. **Encerrar vínculo**: exige motivo (texto livre curto, obrigatório) e data de saída entre a
   entrada e hoje. Grava `saida` e `motivo_saida`; o registro continua `ativo = TRUE` para o
   histórico e a contagem mensal (ADR-035). Audita `encerramento` e devolve `PessoaDesligadaDeServico`.
   Vínculo já encerrado não encerra de novo. Quem tem a mesma pessoa em outro serviço não perde esse vínculo.
8. **Voltar ao serviço** depois de encerrado é um vínculo novo (nova linha), nunca reabrir o antigo.
9. **Leitura**: a lista continua só com quem o `Autorizador` permite. Abrir a janela de uma pessoa
   (mostra CPF, nascimento e telefone, colunas `pessoal`) grava auditoria `acao: 'leitura'` com o id da
   pessoa, uma vez por abertura, sem os valores (regra 8).
10. **Nada é apagado**: não existe "excluir pessoa". Pessoa cadastrada por engano é tratada por
    Administração na planilha, fora desta entrega (ver "Fica de fora").

## Telas

Todas dentro de `/nucleo/pessoas`, que já existe. Sem rota nova de página.

1. **Quem usa e caminho mais curto**: quem coordena um serviço quer deixar uma pessoa nova pronta
   para ser avaliada. Caminho: **Cadastrar pessoa** → preencher nome e escolher o serviço →
   **Cadastrar e vincular**. Dois cliques fora o preenchimento. Para pessoa já existente: busca pelo
   nome → **Vincular a serviço** na linha → escolher o serviço → **Vincular**.
2. **Primeira dobra**: cabeçalho com o botão **Cadastrar pessoa** (só para quem tem permissão), a
   busca e os filtros de papel que já existem. A lista ganha na linha o botão **Abrir** (também só
   quem pode ver os detalhes); a coluna Serviço continua.
3. **Componentes de `src/ui/`**: `CabecalhoPagina` (ação à direita), `Janela`/`JanelaFormulario`,
   `Campo`, `BotaoEnviar`, `FormularioConfirmado`, `Aviso`, `EstadoVazio`, `Etiqueta`,
   `PiscaOndeMudou`, `Notificacao` (`?ok=`). Nenhuma peça nova.
4. **Janela "Cadastrar pessoa"**: campos, todos com rótulo visível:
   - `Nome completo` (obrigatório), `Nome social` (dica "Como a pessoa prefere ser chamada."),
   - `Data de nascimento`, `CPF` (dica "Só números ou com pontos e traço."), `NIS`, `E-mail`,
     `Telefone`, `Cidade`, `Bairro` (os seis em "Mais dados", recolhido por padrão);
   - `Papel` (padrão "Atendido"; "Familiar", "Colaborador"… para os demais) e `Serviço` (lista só
     dos serviços do escopo de quem cadastra; opcional, mas, com papel Atendido, vem com a dica
     "Sem serviço, a pessoa não aparece para avaliar."); `Entrada` (hoje) aparece quando há serviço.
   - Botão principal: **Cadastrar e vincular** quando há serviço; **Cadastrar pessoa** quando não há.
   - Erro: o formulário continua aberto, com tudo o que foi digitado, e a mensagem acima dos campos.
   - Duplicidade provável (regra 3): `Aviso` com "Já existe uma pessoa com o mesmo nome e data de
     nascimento." e dois botões: **É outra pessoa, cadastrar** e (se visível) **Vincular a pessoa que já existe**.
5. **Janela "Abrir pessoa"** (da linha): dados da pessoa (com **Corrigir dados**), os vínculos com
   serviço em lista (serviço, entrada, saída e motivo; ativos primeiro) e o formulário curto
   **Vincular a serviço** (`Serviço`, `Entrada`). Em cada vínculo ativo, **Encerrar vínculo**.
6. **Ação sem volta**: **Encerrar vínculo** usa `FormularioConfirmado` com `Motivo` e `Data de saída`:
   "A pessoa deixa de aparecer para avaliar neste serviço a partir desta data. O histórico fica
   guardado e ela pode voltar com um novo vínculo."
7. **Estados**:
   - Vazio da lista: continua o `EstadoVazio` atual; para quem pode cadastrar, ganha a ação
     **Cadastrar pessoa** e o texto "Cadastre a primeira pessoa e vincule-a a um serviço."
   - Gravando: o botão mostra "Salvando…". Gravou: `?ok=` "Pessoa cadastrada e vinculada ao serviço."
     / "Pessoa cadastrada." / "Vínculo criado." / "Vínculo encerrado." / "Dados corrigidos." e a
     linha pisca (`PiscaOndeMudou`, chave = id).
   - Erro de regra: mensagem da regra (ex.: "CPF inválido. Confira os 11 números."). Conflito de versão:
     "Os dados mudaram enquanto você editava. Reabra e tente de novo."
   - Sem permissão: sem os botões; se abrir a ação por endereço, a camada de aplicação recusa com
     "Você não tem permissão para esta ação." e a pessoa volta à lista.
   - Sem serviço no escopo: o campo `Serviço` mostra "Você ainda não tem serviço no seu escopo. Peça
     à administração." e o cadastro sem serviço continua possível.
8. **Celular e teclado**: janelas em coluna única, botões com 44 px; ordem do teclado: nome, nome
   social, nascimento, papel, serviço, entrada, "Mais dados", botão; Esc fecha a janela. A lista
   mantém a rolagem lateral com a dica já existente.
9. **Gráficos**: nenhum.
10. **Sugestões de melhoria (a Diretoria decide)**: (a) após **Cadastrar e vincular**, oferecer
    **Cadastrar outra pessoa no mesmo serviço** para lançar uma turma; (b) importar uma lista de
    pessoas colada da planilha, como já existe em Acessos e Serviços; (c) mostrar na Saúde e na
    Educação, quando não há ninguém para avaliar, o link "Cadastrar pessoa" para quem tem permissão;
    (d) familiares e responsáveis (`VinculosFamiliares`) nesta mesma janela.

## Fica de fora

Vínculos familiares e responsáveis legais; importação em lote; apagar ou unir cadastros duplicados
(Administração na planilha, por enquanto); pedir à Diretoria a ligação de pessoa fora do escopo por
dentro do Elo; troca de serviço em um gesto só (encerra e vincula nas duas etapas); papéis além de
`atendido` com início e fim próprios (o papel é gravado no cadastro, mas não tem tela de edição);
publicar os eventos em fila; foto e documentos da pessoa.

## Frentes

- **regras e dados**: casos de uso em `src/nucleo/pessoas/` (cadastro, vínculo, encerramento,
  duplicidade), permissões da Diretoria em `dados-iniciais.ts` e em quem já tem a planilha preparada
  (ver "Decisões"), ajuste do catálogo de eventos, testes em `tests/nucleo/`.
- **telas**: janelas e botões em `src/app/(elo)/nucleo/pessoas/` (página, `acoes.ts`, formulários).
- **infraestrutura**: nenhuma.

## Entregas

Uma só, pequena o bastante para uma prévia: casos de uso com testes, permissões, ajuste do evento,
janelas na tela de Pessoas e manual. Arquivos prováveis: `src/nucleo/pessoas/gravacao.ts` (novo),
`src/nucleo/estrutura/dados-iniciais.ts`, `src/nucleo/eventos/catalogo.ts`,
`src/app/(elo)/nucleo/pessoas/`, `tests/nucleo/pessoas-gravacao.test.ts`, manual.

## Critérios de pronto (conferência na prévia)

1. Como Coordenação de um serviço da demonstração, em Pessoas aparece **Cadastrar pessoa**; como
   Leitura, não aparece.
2. Cadastrar "pessoa fictícia" com serviço do escopo: ela aparece na lista com o serviço, e na
   Saúde (ou Educação) aparece para avaliar.
3. CPF inválido mostra o erro e mantém o que foi digitado; repetir o mesmo nome e nascimento mostra o aviso.
4. **Encerrar vínculo** pede motivo e data; depois a pessoa some da lista de avaliar, mas o vínculo
   fica no histórico da janela dela.
5. A Coordenação não vê serviços de outro escopo no campo `Serviço`.
6. Como Diretoria, o campo `Serviço` lista todos.
7. `npm run verificar` e `npm run build` verdes.

## Decisões tomadas sozinho (e o custo se estiverem erradas)

- **Encerrar vínculo mantém `ativo = TRUE` e grava `saida`** (a proposta citava `ativo = FALSE`).
  O histórico de atendimento mensal e o painel de ocupação leem vínculos já encerrados; se fosse
  `ativo = FALSE` eles perderiam o passado. Custo se estiver errada: ajustar a regra e a contagem.
- **Diretoria ganha `core.pessoas.editar` e `core.vinculos.editar` globais** (a proposta diz que
  precisa poder cadastrar). Custo: duas linhas em `PERMISSOES_INICIAIS`; instituições que já
  preparam a estrutura recebem as linhas em "Preparar estrutura" só se a aba de permissões
  estiver vazia, então uma instituição já em uso precisa incluir as duas permissões pela tela de
  acessos, o que a entrega deve conferir e, se faltar essa tela, tratar na preparação.
- **Pessoa já existente fora do escopo não é vinculada pela Coordenação**: ela pede à Diretoria.
  Custo: um passo a mais em casos raros; o contrário vazaria quem é atendido em outro serviço.
- **CPF igual bloqueia, nome mais nascimento só avisa**: duas pessoas distintas podem ter o mesmo nome
  e nascimento (gêmeos, homônimos). Custo: um clique a mais.
- **Cadastro com serviço grava papel `atendido` sozinho**; os demais papéis só quando escolhidos na
  janela. Custo: papel errado se a pessoa for outra coisa; é corrigível pela Administração.
- **Eventos só devolvidos pelo caso de uso**, sem fila, e formato do catálogo ajustado ao que as
  planilhas guardam (ADR-035). Custo: nada consome ainda; quando alguém consumir, publicar é um passo.
- **Abrir pessoa audita leitura** (dados pessoais na janela), mesmo sem a regra citar a proposta.
  Custo: mais linhas na aba de auditoria.
- **Data de entrada pode ser passada**, para lançar quem já é atendido. Custo: histórico lançado por
  engano; corrigir exige Administração na planilha nesta entrega.

## UF e CEP no endereço da pessoa (issue #349)

Especificada em 10/12/2026. Mudança pequena no Núcleo, pedida pela proposta: o cadastro guarda
cidade e bairro, mas não UF nem CEP.

### Objetivo e para quem

Endereço completo da pessoa. Quem usa: quem cadastra ou corrige dados (Coordenação de serviço e
Diretoria), com as permissões que já existem. Ninguém ganha nem perde permissão.

### Entidades

`Pessoas` (`nucleo.pessoas`) ganha duas colunas de texto, opcionais:

| Coluna | Tipo | `sigilo` | Observação |
| --- | --- | --- | --- |
| `uf` | texto (2 letras) | `pessoal` | sigla do estado, sempre maiúscula |
| `cep` | texto | `pessoal` | texto livre, como a pessoa digitou (só tira espaços nas pontas) |

- Migração nova `src/nucleo/banco/migracoes/0013_pessoas_uf_cep.sql` (a última aplicada é a 0012;
  nunca editar a 0002): `ALTER TABLE nucleo.pessoas ADD COLUMN uf text, ADD COLUMN cep text;` mais
  `COMMENT ON COLUMN ... IS 'sigilo: pessoal'` para as duas. Registros antigos ficam com as colunas
  vazias (nulas); nada é preenchido ou apagado.
- `src/nucleo/estrutura/tabelas.ts`: `uf: textoOpcional()`, `cep: textoOpcional()` e as duas no `sigilo`
  (`pessoal`). Acompanhar na `docs/especificacao-banco-de-dados.md` (linha de `nucleo.pessoas`).
- Dados fictícios (`dados-ficticios.ts`): preencher UF e CEP inventados (nunca CEP real de
  instituição ou endereço conhecido).

### Regras de negócio (com teste)

1. `uf` é opcional. Se vier preenchida, é gravada em maiúsculas e precisa ser uma das 27 siglas
   (AC, AL, AP, AM, BA, CE, DF, ES, GO, MA, MT, MS, MG, PA, PB, PR, PE, PI, RJ, RN, RS, RO, RR, SC,
   SP, SE, TO). Fora disso: "UF inválida. Escolha uma das siglas da lista." (`ErroValidacao`).
2. `cep` é texto livre e opcional, sem máscara, sem validação de formato e sem busca automática de
   cidade ou UF (decisão da Diretoria, 09/12/2026). Só se tiram os espaços das pontas; vazio vira nulo.
3. Cadastrar e corrigir dados (`conferirDadosDaPessoa`, `COLUNAS` em `gravacao.ts`) tratam os dois
   campos como os demais; a auditoria registra só os nomes das colunas alteradas (`uf`, `cep`), nunca
   os valores. Corrigir só o CEP não mexe nas outras colunas.
4. Quem vê e quem altera: igual a cidade e bairro (`podeVerPessoa` para ver; quem tem permissão de
   corrigir dados altera). Quem não vê a pessoa não vê UF nem CEP. Leitura individual na janela
   "Abrir pessoa" já registra auditoria como hoje; os campos novos entram na mesma leitura.
5. Testes em `tests/nucleo/pessoas-gravacao.test.ts`: cadastrar com UF e CEP; UF minúscula vira
   maiúscula; UF inválida recusada; CEP livre aceito; correção só de UF/CEP com versão e auditoria
   só com nomes de coluna; pessoa sem UF/CEP continua válida; usuário fora do escopo não consegue ler
   nem corrigir; `sigilo` de `uf` e `cep` é `pessoal`.

### Telas

Tela existente (Pessoas): janelas **Cadastrar pessoa**, **Corrigir dados** e **Abrir pessoa**. Nenhum
componente novo de `src/ui/`; usa `Campo` e o estilo de entrada dos campos vizinhos.

1. **Formulário (`campos-pessoa.tsx`, usado no cadastro e na correção):** dentro de "Mais dados"
   (recolhido por padrão), na ordem `Cidade`, `UF`, `Bairro`, `CEP`.
   - `UF`: lista de escolha com a opção vazia "Selecione" e as 27 siglas (evita erro de digitação;
     no celular abre a lista nativa). Opcional.
   - `CEP`: campo de texto, dica "Pode digitar com ou sem traço." Opcional; no celular, teclado
     numérico não é forçado porque o texto é livre.
   - "Mais dados" abre sozinho se qualquer dos campos (incluindo UF e CEP) já tiver valor
     (`maisDadosAberto` em `formulario-cadastro.tsx`).
2. **Janela "Abrir pessoa" (`page.tsx`):** a lista de dados ganha as linhas `UF` e `CEP` depois de
   `Cidade` e `Bairro`; vazio aparece como o traço que as outras linhas já usam.
3. **Estados:** erro de UF inválida aparece acima dos campos com o texto da regra 1, e o formulário
   continua aberto com tudo o que foi digitado. Gravou: "Dados corrigidos." / "Pessoa cadastrada." (os
   avisos atuais). Sem permissão e conflito de versão: iguais aos de hoje.
4. **Ação sem volta:** nenhuma. **Teclado:** a ordem segue a ordem visual. **Gráficos:** nenhum.
5. **Ações (`acoes.ts`):** ler `uf` e `cep` do formulário e repassar aos casos de uso.
6. **Sugestão de melhoria (a Diretoria decide):** com a contratação futura de um serviço de busca de
   CEP, preencher cidade, bairro e UF sozinho (hoje fora, ver roadmap).

### Fica de fora

Busca automática por CEP; validação de formato do CEP; logradouro, número e complemento; mudar o
`sigilo` de `cidade` (hoje sem sigilo, ver decisões); preencher UF e CEP dos cadastros antigos.

### Frentes

- **regras e dados:** migração 0013, `tabelas.ts`, `gravacao.ts`, dados fictícios, testes.
- **telas:** `campos-pessoa.tsx`, `formulario-cadastro.tsx`, `acoes.ts`, `page.tsx` e manual.
- **infraestrutura:** nenhuma. Sem ADR: a mudança é uma coluna a mais no padrão já decidido (ADR-042).

### Entregas

Uma só. Arquivos prováveis: `src/nucleo/banco/migracoes/0013_pessoas_uf_cep.sql`,
`src/nucleo/estrutura/tabelas.ts`, `src/nucleo/estrutura/dados-ficticios.ts`,
`src/nucleo/pessoas/gravacao.ts`, `src/app/(elo)/nucleo/pessoas/*`, `docs/especificacao-banco-de-dados.md`,
`tests/nucleo/pessoas-gravacao.test.ts`, manual da tela de Pessoas.

### Critérios de pronto (conferência na prévia)

1. Em **Cadastrar pessoa** > "Mais dados" aparecem Cidade, UF, Bairro e CEP; cadastrar com UF e CEP
   preenchidos e abrir a pessoa mostra os dois.
2. Em **Corrigir dados**, alterar só o CEP grava e mostra "Dados corrigidos."; a UF escolhida volta
   selecionada ao reabrir.
3. Pessoa antiga (sem UF e CEP) abre normalmente, com os dois em branco.
4. Quem não tem permissão não vê a pessoa nem os campos.

### Decisões tomadas sozinho (e o custo se estiverem erradas)

- **UF como lista de 27 siglas, e não texto livre.** Se a Diretoria quiser texto livre, é trocar o
  campo e tirar a regra 1; custo baixo. Se o endereço for de fora do Brasil, a lista não serve (custo: nova proposta).
- **`uf` e `cep` com sigilo `pessoal`**, como pedido. Observação: hoje `cidade` não tem sigilo e
  `bairro` tem. Não mudei `cidade` (fora do pedido); se a Diretoria quiser `cidade` também `pessoal`,
  é uma migração de comentário e uma linha em `tabelas.ts`.
- **Sem ADR**, por ser só coluna nova no padrão existente.
- **Posição dos campos** (Cidade, UF, Bairro, CEP): só ordem de tela; trocar é trivial.

---

# Mais de um papel por pessoa (issue #348)

Especificada em 10 de dezembro de 2026 · App: Núcleo (plataforma) · Sem ADR: não muda a arquitetura,
só usa a aba `Papeis`, que já existe.

## Objetivo e para quem

Hoje o papel (atendido, familiar, colaborador, voluntário, doador, parceiro) só é gravado no
cadastro, e o sistema soma "atendido" sozinho ao vincular a serviço. Não há como dar a uma pessoa
já cadastrada **outro papel** nem encerrar um papel que ela deixou de ter (fica de fora da #198).
Esta entrega dá isso na janela "Abrir pessoa". Quem usa: Coordenação de serviço e Diretoria.

## Usuários e permissões

Decisão da Diretoria (09/12/2026): as mesmas permissões de hoje, sem perfil nem tela nova.

| Quem | O que pode | Permissão |
| --- | --- | --- |
| Diretoria e Coordenação de serviço | Acrescentar e encerrar papel de uma pessoa que já podem ver | `Autorizador.podeEditarPessoa` (vê a pessoa e tem `core.pessoas.editar`) |
| Demais perfis | Veem os papéis (se já veem a pessoa); sem botões | — |

## Entidades

Nenhuma aba nova e nenhuma coluna nova. `Papeis` já tem `pessoa_id`, `papel`, `inicio` e `fim`
(sem `sigilo`). Papel **ativo** = linha ativa com `fim` vazio; papel **encerrado** = `fim`
preenchido, a linha continua `ativo = TRUE` para o histórico (mesma lógica do vínculo de serviço).
Nada é apagado.

## Regras de negócio (com teste)

1. **Acrescentar papel**: a pessoa precisa existir, ser visível e editável por quem grava
   (`podeEditarPessoa`); sem isso, recusa com "Você não tem permissão para esta ação."
2. **Papel válido**: só os de `PAPEIS`; outro valor recusa com "Escolha o papel da pessoa."
3. **Um papel ativo de cada tipo**: se a pessoa já tem o mesmo papel ativo, recusa com
   "Esta pessoa já tem o papel <nome>. Encerre o anterior para abrir outro." Tipos diferentes
   acumulam (atendido + colaborador). Para repetir o tipo, encerra o anterior e abre outro (nova linha).
4. **Início** padrão hoje; aceita data passada; recusa data futura ("A data de início não pode ser
   no futuro.") e data inválida.
5. **Encerrar papel**: grava `fim` (padrão hoje; entre o `inicio` e hoje; nunca futuro) usando a
   versão lida (conflito: "Os dados mudaram enquanto você editava. Reabra e tente de novo.").
   Papel já encerrado não encerra de novo. Não pede motivo (o papel não tem coluna para isso).
6. **Atendido com serviço ativo**: não se encerra o papel `atendido` enquanto a pessoa tem vínculo
   de serviço ativo (sem `saida`): "Encerre antes os vínculos com serviço desta pessoa." Motivo: a
   Saúde e a Educação listam quem avaliar pelo papel; encerrar só o papel esconderia a pessoa de
   uma avaliação em andamento sem aviso. Os demais papéis encerram sem essa condição.
7. **Vincular a serviço** continua somando `atendido` sozinho só se a pessoa não tem esse papel
   ativo (já é assim; teste de que não duplica, inclusive após acrescentar `atendido` à mão).
   Voltar a ser atendido depois de encerrado cria linha nova.
8. **Auditoria**: acrescentar audita `inclusao` em `Papeis` (`colunas: ['pessoa_id','papel','inicio']`);
   encerrar audita `encerramento` com as colunas alteradas (`fim`). Nunca valores.
9. **Quem vê quem não muda**: ter ou perder um papel não altera o escopo de visibilidade
   (`podeVerPessoa` não lê papéis). Teste de regressão.
10. **Lista e filtros**: o filtro por papel e a coluna "Papel" de `/nucleo/pessoas` mostram só papéis
    ativos (já é assim) e passam a mostrar todos os ativos de quem acumula.
11. **Janela abrir pessoa** devolve os papéis da pessoa (ativos primeiro, depois encerrados),
    com `podeEncerrar` por papel; a leitura já é auditada pela abertura da janela (regra 9 acima).

## Telas

Tudo dentro de "Abrir pessoa", em `/nucleo/pessoas`; sem rota nova.

1. **Quem usa e caminho mais curto**: quem coordena percebe que um atendido também é colaborador.
   Abrir pessoa → **Acrescentar papel** → escolher o papel → **Acrescentar**: três cliques fora a escolha.
2. **Primeira dobra**: a seção **Papéis** fica logo depois dos "Dados" e antes dos "Serviços": é
   curta e dá o contexto de quem a pessoa é. Ação principal: **Acrescentar papel**.
3. **Componentes de `src/ui/`**: `Etiqueta`, `Campo`, `BotaoEnviar`, `FormularioConfirmado`, `Aviso`,
   `Notificacao` (`?ok=`), `PiscaOndeMudou`. Nenhuma peça nova; mesmo desenho da seção "Serviços".
4. **Seção Papéis**: lista com o nome do papel, `Etiqueta` Ativo/Encerrado e "Desde dd/mm/aaaa"
   (e "até dd/mm/aaaa" se encerrado). Em cada papel ativo, **Encerrar papel** (só quem pode editar).
5. **Acrescentar papel**: formulário curto na seção, igual ao "Vincular a serviço": `Papel` (lista só
   com os tipos que a pessoa não tem ativos; rótulos "Atendido", "Familiar", "Colaborador",
   "Voluntário", "Doador", "Parceiro") e `Início` (hoje; pode ser data passada). O formulário só aparece
   para quem pode editar e se ainda houver tipo livre.
6. **Ação sem volta**: **Encerrar papel** usa `FormularioConfirmado` com `Data de fim`: "A pessoa
   deixa de aparecer como <papel> nas listas e filtros a partir desta data. O histórico fica guardado
   e ela pode voltar a ter este papel com um novo início."
7. **Estados**:
   - Vazio: "Esta pessoa ainda não tem papel registrado." (cadastros antigos podem não ter).
   - Gravando: botão "Salvando…". Gravou: `?ok=` "Papel acrescentado." / "Papel encerrado." e a linha pisca.
   - Erro de regra: a mensagem da regra, no `Aviso` no topo da janela, com a janela aberta.
   - Já tem todos os tipos: o formulário some e aparece "Esta pessoa já tem todos os papéis ativos."
   - Sem permissão: sem os botões; se vier por endereço, recusa com "Você não tem permissão para esta ação."
8. **Celular e teclado**: coluna única, botões de 44 px, ordem do teclado: Papel, Início, Acrescentar,
   depois Encerrar papel de cada linha; Esc fecha a janela.
9. **Gráficos**: nenhum.
10. **Sugestões (a Diretoria decide)**: (a) mostrar os papéis também como etiquetas ao lado do nome
    na lista, hoje só na coluna "Papel"; (b) ao acrescentar "Colaborador", lembrar que o acesso ao
    Elo é dado na tela de Acessos (papel não dá acesso).

## Fica de fora

Corrigir início ou fim de um papel já gravado; papéis novos além dos seis de `PAPEIS`; dar acesso ao
sistema ou perfil a partir do papel (continua em Acessos); alterar visibilidade por papel; importar
papéis em lote; mudar o cadastro inicial (`cadastrarPessoa` continua com um papel só).

## Frentes

- **regras e dados**: `acrescentarPapel` e `encerrarPapel` em `src/nucleo/pessoas/gravacao.ts`;
  `PessoaAberta` ganha `papeis`; testes em `tests/nucleo/pessoas-gravacao.test.ts`. Sem migração.
- **telas**: seção "Papéis" na janela e duas ações em `src/app/(elo)/nucleo/pessoas/`
  (`page.tsx`, `acoes.ts`); atualizar o manual (assunto de Pessoas).
- **infraestrutura**: nenhuma.

## Entregas

Uma só. Arquivos prováveis: `src/nucleo/pessoas/gravacao.ts`, `src/app/(elo)/nucleo/pessoas/page.tsx`
e `acoes.ts`, `tests/nucleo/pessoas-gravacao.test.ts`, manual em `src/app/(elo)/ajuda/`.

## Critérios de pronto (conferência na prévia)

1. Como Coordenação ou Diretoria, abrir uma pessoa só "Atendido" e **Acrescentar papel** "Colaborador":
   a lista mostra os dois papéis, e o filtro "Colaborador" a encontra.
2. Tentar acrescentar de novo "Colaborador" não é possível (some da lista de escolha); pela mesma
   regra, o servidor recusa.
3. **Encerrar papel** "Colaborador" pede a data, e depois ele aparece como Encerrado na janela e
   sai do filtro; "Atendido" continua.
4. Encerrar "Atendido" com vínculo ativo é recusado com a mensagem da regra 6.
5. Como Leitura, não aparecem os botões.
6. `npm run verificar` e `npm run build` verdes.

## Decisões tomadas sozinho (e o custo se estiverem erradas)

- **Mesma permissão do "Corrigir dados"** (`podeEditarPessoa`), como a Diretoria pediu. Custo: nenhum.
- **Encerrar `atendido` é bloqueado com vínculo de serviço ativo.** Custo se errada: um passo a mais
  (encerrar o vínculo antes); remover a trava é uma linha e um teste.
- **Encerrar papel não pede motivo**, porque `Papeis` não tem coluna para isso e não se muda a
  estrutura sem pedido. Custo: sem o porquê no histórico; acrescentar coluna exigiria migração.
- **Encerrar grava `fim` e mantém `ativo = TRUE`**, como no vínculo de serviço (a proposta pede "com
  fim"). Custo: nenhum para o que já lê `fim`.
- **Papel não dá acesso ao sistema.** Custo: quem espera o contrário precisa ir em Acessos.
- **Corrigir datas de papel já gravado fica de fora**; erro se corrige encerrando e abrindo outro.
