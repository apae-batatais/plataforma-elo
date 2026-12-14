# Especificação · Cadastro de pessoas em lote (issue #350)

Especificada em 10 de dezembro de 2026 · Decisão de arquitetura: ADR-047 · App: Núcleo (plataforma)

## Objetivo e para quem

Hoje só dá para cadastrar uma pessoa por vez (`docs/especificacao-pessoas-e-vinculos.md`). Quem migra de
uma planilha de controle própria precisa digitar tudo. Esta entrega traz a **importação de pessoas por
planilha (.xlsx)** com o mesmo jeito de trabalhar da importação da folha do Orçamento: envio do arquivo,
o Elo **sugere a coluna de cada campo pelo título**, a pessoa confere e ajusta (DE-PARA), e um **relatório
antes de gravar** diz quem entra, quem já existe e quem tem problema. Quem usa: Coordenação de serviço e Diretoria.

Decisão da Diretoria (09/12/2026): a importação traz **só os dados básicos**. **Papel e vínculo com serviço
continuam sendo feitos pessoa por pessoa**, como hoje; não entram aqui.

**Depende da #349** (campos UF e CEP no cadastro). A entrega só começa depois que a #349 entrar na `main`,
porque a importação usa as mesmas colunas e a mesma conferência dos dados da pessoa.

## Usuários e permissões

| Quem | O que pode | Permissão |
| --- | --- | --- |
| Diretoria | Importar pessoas | `core.pessoas.editar` global (já existe, ADR-035) |
| Coordenação de serviço | Importar pessoas | `core.pessoas.editar` em algum escopo (a mesma do botão **Cadastrar pessoa**) |
| Demais perfis | Não veem o botão; se abrirem o endereço, recebem "Você não tem permissão para esta ação." | — |

- Como no cadastro individual, pessoa cadastrada e ainda sem vínculo fica visível para quem a cadastrou e
  para a Diretoria (regra que já existe em `podeVerPessoa`). A Coordenação que importa 200 pessoas as vê
  na lista e vai vinculando uma a uma.
- A importação **não** cria vínculo, **não** tem campo de serviço e **não** exige `core.vinculos.editar`.

## Entidades

Nenhuma tabela nova e nenhuma coluna nova (as colunas UF e CEP vêm da #349). Grava em `Pessoas` e `Papeis`,
com o `sigilo` que já existe. Nada da importação fica guardado: o arquivo é lido na hora e descartado.

Campos que o DE-PARA oferece (o "PARA"), com os títulos que o Elo reconhece sem diferenciar maiúscula,
acento e pontuação:

| Campo | Obrigatório | Títulos reconhecidos (exemplos) |
| --- | --- | --- |
| Nome completo | sim | nome, nome completo, pessoa, atendido, aluno, usuário |
| CPF | não | cpf, cpf/mf, documento |
| NIS | não | nis, pis, nis/pis, número social |
| E-mail | não | e-mail, email, correio eletrônico |
| Telefone | não | telefone, celular, fone, contato |
| Cidade | não | cidade, município |
| Bairro | não | bairro |
| UF | não | uf, estado |
| CEP | não | cep |
| Data de nascimento | não | nascimento, data de nascimento, data nasc |
| Nome social | não | nome social, apelido |

Nome social e data de nascimento não estavam na lista da proposta; ver "Decisões tomadas sozinho".

## Regras de negócio (com teste)

1. **Quem importa**: sem `core.pessoas.editar` em algum escopo, a análise e a gravação são recusadas
   (teste: Diretoria e Coordenação podem; Técnico avaliador, Leitura e Administração não).
2. **Análise não grava nada**: o passo "Conferir" lê o arquivo e devolve o relatório; só o passo
   "Cadastrar" grava (teste: após a análise, a contagem de `Pessoas` não muda).
3. **DE-PARA sugerido pelos títulos**: o Elo escolhe a aba com mais títulos reconhecidos, acha a linha do
   cabeçalho (entre as 15 primeiras) e sugere a coluna de cada campo. Uma coluna não vale para dois campos.
   A pessoa pode trocar a aba, a linha do cabeçalho e cada coluna, ou marcar "Não importar este campo".
   **Nome completo é obrigatório**: sem coluna para ele, não avança ("Escolha a coluna do nome.").
4. **Mesma conferência do cadastro individual**: cada linha passa por `conferirDadosDaPessoa` (nome com 2
   letras ou mais; CPF com dígitos verificadores; NIS com 11 dígitos; e-mail e data válidos; nascimento
   não futuro; mais as regras de UF e CEP da #349). Linha inválida **não entra** e aparece no relatório
   como "Com problema", com a coluna e o que fazer ("CPF inválido. Confira os 11 números."). Uma linha
   inválida nunca impede as outras.
5. **Duplicidade, a mesma regra do cadastro individual**:
   - **CPF** igual ao de pessoa ativa do cadastro: a linha **não entra** ("Já está no cadastro");
   - **nome (sem acento e sem diferença de maiúscula) + data de nascimento** iguais ao de pessoa ativa:
     a linha **não entra por padrão** e aparece como "Pode ser a mesma pessoa", com a caixa **É outra
     pessoa, cadastrar** para a pessoa marcar linha a linha (a gravação respeita a marca);
   - sem CPF e sem nascimento na linha, não há como comparar: a linha entra.
6. **Duplicidade dentro do arquivo**: o mesmo CPF em duas linhas do arquivo, ou o mesmo nome + nascimento,
   é tratado como se a primeira linha já estivesse cadastrada: a primeira entra, as seguintes aparecem
   como "Repetida no arquivo" (CPF) ou "Pode ser a mesma pessoa" (nome + nascimento).
7. **Sigilo de quem já existe**: o relatório nunca diz **quem** é a pessoa que já existe nem em que serviço
   está, mesmo que ela seja visível para quem importa; diz só "Já está no cadastro da instituição" (a
   linha é do arquivo de quem importa, e com 500 linhas o relatório não vira uma consulta ao cadastro).
   Pessoa já existente e visível pode ser vinculada depois, abrindo-a na lista.
8. **Gravar**: cada pessoa que entra é gravada como no cadastro individual, com o papel padrão `atendido`
   (início hoje) e **sem vínculo**; audita `inclusao` em `Pessoas` e `Papeis` com os nomes das colunas
   preenchidas, nunca os valores. CPF e NIS ficam só com dígitos.
9. **Reconferência na gravação**: a proposta volta do navegador e o servidor **refaz tudo** (permissão,
   conferência dos dados e duplicidade contra o cadastro de agora), porque o cadastro pode ter mudado entre
   o relatório e o clique. Linha que virou duplicada nesse intervalo não entra e é contada como tal no
   resultado. A proposta é validada por esquema; proposta adulterada ou incompleta é recusada.
10. **Limites**: arquivo .xlsx de até 5 MB (limite que a plataforma já tem) e até **500 pessoas por importação**
    (linhas vazias não contam). Acima disso: "O arquivo tem mais de 500 pessoas. Divida em partes e
    importe uma de cada vez." O limite protege a gravação, que é feita pessoa a pessoa.
11. **Falha no meio da gravação**: a gravação segue linha a linha. Se uma linha falha por erro inesperado,
    as já gravadas ficam, a tela diz "N pessoas cadastradas; M não foram cadastradas" com o motivo, e
    **enviar o mesmo arquivo de novo é seguro**: quem já entrou aparece como "Já está no cadastro".
12. **Células do Excel**: CPF, NIS, CEP e telefone digitados como número perdem os zeros da frente; o Elo
    completa CPF (11), NIS (11) e CEP (8) com zeros à esquerda quando a célula é número. Datas aceitas:
    data do Excel, `dd/mm/aaaa` e `aaaa-mm-dd`; outro formato vira "Data de nascimento inválida".
    Fórmulas usam o resultado; erro de fórmula (`#REF!`) vira célula vazia.
13. **Nada é apagado**: a importação só inclui; nunca altera nem encerra pessoa existente.

## Telas

Uma página nova, `/nucleo/pessoas/importar`, e um botão na tela de Pessoas.

1. **Quem usa e caminho mais curto**: quem tem uma lista pronta e quer cadastrar todo mundo. Caminho:
   **Importar planilha** (em Pessoas) → escolher o arquivo → **Continuar** → conferir as colunas →
   **Conferir pessoas** → **Cadastrar N pessoas**. Quatro cliques fora a escolha do arquivo, se o Elo
   acertar as colunas.
2. **Primeira dobra da tela de Pessoas**: o cabeçalho ganha o botão secundário **Importar planilha**, ao
   lado de **Cadastrar pessoa** (só para quem tem permissão). Nada mais muda na lista.
3. **Componentes de `src/ui/`**: `CabecalhoPagina`, `Campo`, `BotaoEnviar`, `Aviso`, `EstadoVazio`,
   `Etiqueta`, `Notificacao` (`?ok=`), `tabela` de `pagina.tsx`, `FormularioConfirmado`. Os três passos
   seguem o desenho da tela `importar-folha` do Orçamento (que é a referência visual), sem importar nada
   dela. Nenhuma peça nova em `src/ui/`.
4. **Passo 1 · Enviar**: título "Importar pessoas por planilha"; texto "Envie um arquivo .xlsx com uma
   linha por pessoa. Papel e serviço você define depois, em cada pessoa." Campo **Arquivo (.xlsx)**
   com a dica "Até 5 MB e 500 pessoas." Botão principal: **Continuar**. Link discreto: **Voltar para Pessoas**.
   Erro de arquivo (não é .xlsx, vazio, grande demais, sem abas): mensagem acima do campo, em linguagem simples.
5. **Passo 2 · Conferir as colunas** (DE-PARA): "Encontramos estas colunas. Confira se cada campo está
   ligado à coluna certa." Escolha da **Aba** e da **Linha do cabeçalho** (já sugeridas). Uma linha por campo
   do cadastro, com o rótulo do campo à esquerda (marcando o obrigatório) e, à direita, a lista com os
   títulos das colunas do arquivo, mais **Não importar este campo**. Ao lado de cada escolha, as três
   primeiras linhas de exemplo daquela coluna, para a pessoa se certificar. O arquivo é enviado de novo a
   cada passo (a plataforma não guarda o arquivo). Botão principal: **Conferir pessoas**; secundário:
   **Voltar**. Ao trocar a aba ou a linha do cabeçalho, as sugestões são refeitas.
6. **Passo 3 · Relatório antes de gravar**:
   - Primeira dobra: o resumo em números de destaque, nesta ordem: **Entram** (N), **Já estão no
     cadastro** (N), **Podem ser a mesma pessoa** (N), **Com problema** (N). Em seguida a frase "Nada foi
     gravado ainda." e o botão principal **Cadastrar N pessoas** (N = quem entra, mais as marcadas
     "É outra pessoa"). Se N é zero, o botão não aparece e o texto diz "Nenhuma pessoa nova para cadastrar."
   - Abaixo, uma tabela com **Linha do arquivo**, **Nome**, **CPF** (mascarado: `***.456.789-**`),
     **Situação** (`Etiqueta`) e **O que fazer**, com filtros por situação (padrão: mostrar tudo,
     problemas primeiro). Situações: "Entra", "Já está no cadastro", "Repetida no arquivo", "Pode ser a
     mesma pessoa" (com a caixa **É outra pessoa, cadastrar**) e "Com problema" (com o motivo).
   - Em tabela longa (mais de 50 linhas), rolagem dentro da tabela e cabeçalho fixo; o botão
     **Cadastrar** repete no fim da página.
   - Ação sem volta: **Cadastrar N pessoas** usa `FormularioConfirmado`: "Vamos cadastrar N pessoas com os
     dados básicos, sem papel de serviço e sem vínculo. Não há botão de desfazer em lote; cada pessoa pode
     ser corrigida depois na sua janela." Botão da confirmação: **Cadastrar**.
7. **Estados**:
   - Gravando: o botão mostra "Cadastrando…" e fica desligado (evita clique duplo).
   - Gravou: volta para `/nucleo/pessoas?ok=` com "N pessoas cadastradas." (e, se houve linhas que não
     entraram, "N pessoas cadastradas; M ficaram de fora, veja o motivo na importação."). A lista mostra
     as pessoas novas (aparecem para quem importou) e as linhas novas piscam (`PiscaOndeMudou`).
   - Vazio: arquivo sem nenhuma linha de pessoa depois do cabeçalho: "Não achamos nenhuma pessoa abaixo do
     cabeçalho. Confira a aba e a linha do cabeçalho."
   - Erro: a mensagem fica acima do formulário e o passo atual continua aberto; no passo 2, as escolhas
     já feitas permanecem.
   - Sem permissão: sem botão em Pessoas; por endereço, "Você não tem permissão para esta ação." e volta à lista.
8. **Celular e teclado**: coluna única, botões com 44 px; no passo 2 cada campo ocupa um bloco com a
   lista de colunas embaixo do rótulo; a tabela do relatório rola de lado com a dica já usada nas outras
   tabelas. Ordem do teclado: arquivo, Continuar; aba, linha do cabeçalho, campos de cima para baixo,
   Conferir pessoas; filtros, caixas "É outra pessoa", Cadastrar.
9. **Gráficos**: nenhum (os quatro números do resumo são números de destaque, não gráfico).
10. **Sugestões de melhoria (não estão na proposta; a Diretoria decide)**: (a) botão **Baixar planilha de
    exemplo** com os títulos que o Elo reconhece; (b) botão **Baixar linhas com problema** (.xlsx) para a
    pessoa corrigir no Excel e reenviar só elas; (c) escolher um serviço único para vincular todo mundo no
    final (hoje fica de fora por decisão da Diretoria); (d) importar para atualizar dados de quem já existe.

## Fica de fora

Papel e vínculo com serviço na importação (decisão de 09/12/2026); atualizar ou unir quem já existe;
importar CSV, ODS ou texto colado; foto e documentos; vínculos familiares; mais de 500 pessoas por
arquivo; guardar o arquivo enviado; consulta de quem é a pessoa duplicada; desfazer uma importação em lote;
mudar a importação da folha do Orçamento (ela continua com o motor próprio, ver ADR-047).

## Frentes

- **regras e dados**: casos de uso em `src/nucleo/pessoas/importacao.ts` (analisar e importar) reaproveitando
  `conferirDadosDaPessoa` e a conferência de duplicidade, que sai de `cadastrarPessoa` para uma função
  comum em `gravacao.ts`; leitura genérica de .xlsx e sugestão de colunas em `src/nucleo/importacao/`
  (ADR-047); testes em `tests/nucleo/` com PGlite e um .xlsx montado no teste (como os do Orçamento).
- **telas**: página `src/app/(elo)/nucleo/pessoas/importar/` (página, `acoes.ts`, formulários dos três
  passos) e o botão na página de Pessoas. A entrega atualiza a **Ajuda** e o manual com o passo a passo
  (decisão de 21/11/2026), sem nome de instituição, unidade ou cidade reais nos exemplos.
- **infraestrutura**: nenhuma. `exceljs` já é dependência, e o limite de 5 MB das ações já existe.

## Entregas

Uma só, depois da #349: motor genérico de leitura e DE-PARA no Núcleo, casos de uso com testes, página
de três passos, botão em Pessoas, Ajuda e manual. Arquivos prováveis: `src/nucleo/importacao/` (novo),
`src/nucleo/pessoas/importacao.ts` (novo), `src/nucleo/pessoas/gravacao.ts` (extrair a duplicidade),
`src/app/(elo)/nucleo/pessoas/importar/`, `src/app/(elo)/nucleo/pessoas/page.tsx`,
`tests/nucleo/pessoas-importacao.test.ts`. **Pode conflitar com a #349** em `gravacao.ts`, `tabelas.ts`
e na página de Pessoas; por isso a ordem é #349 primeiro, e esta entrega parte da `main` depois dela.

## Critérios de pronto (conferência na prévia)

1. Como Coordenação ou Diretoria, em Pessoas aparece **Importar planilha**; como Leitura, não aparece.
2. Enviar uma planilha de exemplo (fictícia) com títulos como "Nome", "CPF", "Celular", "Município":
   o passo 2 já vem com as colunas certas.
3. O relatório mostra os quatro números e **"Nada foi gravado ainda."**; a lista de Pessoas ainda não mudou.
4. Uma linha com CPF inválido aparece como "Com problema", com o motivo, e as outras entram.
5. Uma linha com CPF de quem já está no cadastro aparece como "Já está no cadastro" (sem revelar quem); a
   mesma pessoa duas vezes no arquivo aparece como "Repetida no arquivo".
6. Uma linha com nome e nascimento iguais a alguém do cadastro aparece como "Pode ser a mesma pessoa" e só
   entra se a caixa "É outra pessoa, cadastrar" estiver marcada.
7. **Cadastrar N pessoas** pede confirmação; depois a lista mostra as pessoas novas, sem serviço.
   Enviar o mesmo arquivo de novo mostra todas como "Já estão no cadastro".
8. Cada pessoa nova abre com os dados importados, inclusive UF e CEP, e pode ser vinculada a serviço pela janela.
9. `npm run verificar` e `npm run build` verdes.

## Decisões tomadas sozinho (e o custo se estiverem erradas)

- **Data de nascimento e nome social entram como campos opcionais do DE-PARA**, embora a proposta não os
  liste. Motivo: a regra de duplicidade que a proposta manda repetir ("nome e nascimento iguais avisam")
  não funciona sem o nascimento. Custo se estiver errada: tirar dois campos da lista; nada muda no resto.
- **Papel padrão `atendido`, sem vínculo.** A proposta diz que papel e vínculo ficam para depois, mas a
  janela de Pessoas ainda não permite trocar o papel de quem já existe (ADR-035), e uma pessoa sem papel
  algum ficaria fora dos filtros. Custo se estiver errada: quem não é atendido (colaborador, doador) entra
  como atendido e a Administração corrige no armazenamento; a saída é a Diretoria pedir uma tela para trocar o papel.
- **Máximo de 500 pessoas por arquivo.** Número escolhido por mim para a gravação pessoa a pessoa caber
  numa ação do servidor. Custo se estiver errada: listas maiores precisam ser divididas; subir o limite
  exige medir o tempo de gravação.
- **Linha duplicada por nome e nascimento não entra por padrão** (a pessoa marca para entrar). A proposta
  diz "avisam"; no lote, entrar por padrão enchia o cadastro de duplicatas. Custo: um clique por linha, só nos casos de aviso.
- **O relatório não diz quem é a pessoa que já existe**, nem quando ela é visível a quem importa. Custo:
  quem quiser ver a pessoa precisa procurá-la na lista; é a escolha segura para não vazar atendidos de outro serviço.
- **Importação reenviada é segura** (idempotente por CPF) e não existe "desfazer lote". Custo: importação
  com coluna ligada errada precisa de correção pessoa a pessoa; por isso o relatório mostra amostras e a
  confirmação avisa. A sugestão (b) e um futuro "desfazer" ficam para a Diretoria decidir.
- **Motor de leitura de planilha novo no Núcleo, sem tocar no Orçamento** (ADR-047). Custo: um pouco de
  código parecido nos dois lugares até a Diretoria pedir para unificá-los.
