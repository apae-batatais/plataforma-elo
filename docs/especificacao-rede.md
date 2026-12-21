# Especificação — Várias instituições no Elo (Rede)

Decisão de arquitetura: ADR-012. Este documento descreve o que muda para quem usa.
"Instituição" é cada Apae ou entidade que usa o Elo, inclusive a Apae Batatais.
"Operadora" é quem mantém o Elo: hoje a Apae Batatais; no futuro, uma empresa.

> **Atualizado na entrega 11 do banco (ADR-042, 12/2026).** Os dados de cada instituição e o cadastro da
> rede moram em bancos Postgres, não em planilhas. Onde este documento disser "planilha", "aba",
> "Preparar estrutura" ou "IDs das planilhas", vale o resumo abaixo; o texto antigo fica como histórico.
>
> - **Cadastro da instituição**: nome curto, razão social, domínio, endereços, unidades iniciais,
>   administradores iniciais, e-mail de envio e o **link da pasta** do Drive (opcional, ADR-053). Ao salvar,
>   o Elo confere a pasta e cria a **pasta de anexos** dentro dela (fotos, vídeos, currículos).
> - **Conferir** mostra a pasta, a pasta de anexos, a situação do banco ("Banco ainda não criado",
>   "Banco desatualizado", "Banco em dia") e a configuração inicial (perfis e permissões).
> - **Criar banco** cria o projeto no Neon, aplica as migrações e grava a configuração inicial. **Atualizar
>   banco** aplica as migrações pendentes. **Aplicar atualização** (e **Aplicar atualização em todas**) grava
>   perfis, permissões, áreas e unidades novos, sem apagar nem alterar o que existe.
> - Sem banco criado, a instituição não abre: aparece "Banco ainda não criado". A rede só funciona com
>   `BANCO_REDE_URL` (banco da Operadora); a variável `PLANILHAS` e os IDs de planilha não são mais usados.
> - Auditoria da rede e da instituição continua só com colunas e contagens, nunca valores.

> **Endereço único (proposta #424, ADR-052).** A descoberta da instituição pelo endereço e o login só com o domínio do endereço
> (regras 1 e 2 abaixo e o passo de DNS do passo a passo) foram substituídos; ver `docs/especificacao-rede-endereco-unico.md`. Entregue (3 de 3): registro central (`rede.acessos`), entrada única, troca de
> instituição pelo menu da pessoa e registro acompanhando a tela Acessos. O cadastro não tem mais "Endereços"; tem "Entrada pelo domínio".

## Quem faz o quê
| Quem | O que faz |
| --- | --- |
| Administração da rede (Operadora) | Cadastra, confere, prepara a estrutura, suspende e reativa instituições; publica atualizações e roda "Preparar estrutura de todas" depois delas; dá suporte técnico. Não vê dados das instituições |
| TI ou Diretoria da instituição | Cria o endereço `elo.<domínio>` no DNS, cria as planilhas no próprio Drive e compartilha com a conta de serviço |
| Administração da plataforma (de cada instituição) | Pode rodar "Preparar estrutura" da própria instituição; cadastra unidades, áreas, serviços e acessos da sua instituição |

## Telas novas
1. **Rede › Instituições** (só Administração da rede, no endereço da Operadora):
   lista com situação, endereço, domínio e estado das planilhas (encontradas,
   compartilhadas, estrutura em dia). Ações: cadastrar, alterar, suspender, reativar.
2. **Cadastro de uma instituição**: nome curto, razão social, domínio de e-mail,
   endereços de acesso, unidades iniciais, IDs das planilhas e e-mails dos
   administradores iniciais. Botão **Conferir** testa cada planilha e mostra o
   que falta, em português, sem gravar nada. Na conferência, **Preparar
   estrutura** cria as abas e a configuração inicial (unidades do cadastro,
   áreas, perfis e permissões), com auditoria na rede e na instituição.
   **Preparar estrutura de todas** faz o mesmo nas ativas e em preparação.
3. **Endereço não cadastrado** (pública): explica que o endereço não pertence a
   nenhuma instituição do Elo, sem mostrar dados.

## Passo a passo para uma instituição nova
1. A Administração da rede cadastra a instituição ("em preparação").
2. A instituição cria `elo.<domínio>` no DNS (CNAME); a Operadora inclui o
   endereço na Netlify e no cliente OAuth do Google.
3. A instituição cria as planilhas no próprio Drive e compartilha com a conta de serviço.
   A partir da R4: cria só o Drive compartilhado "Elo · <instituição>", inclui a conta de
   serviço como Gerente de conteúdo e envia o link.
4. A Administração da rede cola os IDs, usa **Conferir** e, na conferência, **Preparar
   estrutura**. A partir da R4: cola só o link da pasta e salva; o Elo confere e prepara sozinho.
   Com a estrutura em dia, clica em **Ativar**.
5. O administrador inicial entra com tudo pronto e cadastra a organização e os acessos.

## Regras (com teste)
1. Cada requisição usa só as planilhas da instituição do endereço acessado.
2. Login só com e-mail do domínio da instituição do endereço; a sessão de uma não vale em outra.
3. Instituição suspensa: ninguém entra; os dados continuam no Drive dela.
4. A Administração da rede não vê pessoas, folha nem orçamento de nenhuma instituição, inclusive da Apae Batatais.
5. Nada de uma instituição fica fixo no código: nome, domínio, unidades e áreas vêm do cadastro.
6. Toda alteração no cadastro da Rede registra auditoria (colunas, nunca valores).
7. Sem a planilha `rede`, o Elo funciona como hoje, com uma instituição só.

## Manual e Ajuda
Cada entrega atualiza o manual e a tela Ajuda no mesmo Pull Request, só com o
que já existe:
- R1: "Primeiros passos" explica o endereço próprio de cada instituição.
- R2: capítulo "Administração da rede" (visível só para esse perfil).
- R3: guia à parte "Como trazer uma instituição para o Elo" e termo de adesão.

## Demonstração
Duas instituições fictícias e uma Operadora fictícia, para conferir na prévia que uma
instituição não vê a outra e que a Administração da rede não vê dados de nenhuma.

Nomes na demonstração e nas prévias (decisão da Diretoria na proposta #72; nenhum deles
leva "Apae"):

| O que | Nome | Nome por extenso (tela de entrada) |
| --- | --- | --- |
| Instituição fictícia 1 (código `exemplo`) | Instituição Exemplo A | Instituição Exemplo A (fictícia) |
| Instituição fictícia 2 (código `modelo`) | Instituição Exemplo B | Instituição Exemplo B (fictícia) |
| Operadora fictícia (Administração da rede) | Instituição Operadora da Plataforma | — |

Valem só para a demonstração e as prévias; as instituições reais não mudam.

## Configuração na hospedagem (R1)
As instituições ficam só no cadastro da rede, no banco da Operadora. As variáveis `DOMINIO`, `PLANILHAS`,
`ADMINISTRADORES_INICIAIS`, `INSTITUICOES`, `INSTITUICAO_NOME` e `INSTITUICAO_RAZAO_SOCIAL` foram retiradas do código
(entrega 12 da migração para o banco): se ainda existirem na Netlify, são ignoradas e podem ser apagadas.

As credenciais (`GOOGLE_CONTA_SERVICO`, `GOOGLE_CLIENT_ID`, `SESSAO_SEGREDO`)
são da Operadora e valem para todas. Na R2, a lista sai das variáveis e passa
para a planilha `rede`, com a tela de cadastro.

## Configuração da Operadora (R2)
A Operadora cria a planilha da rede no próprio Drive (em branco), compartilha
com a conta de serviço e cadastra na Netlify a variável `REDE`:

```json
{"planilha":"<id da planilha da rede>","dominio":"<domínio dos e-mails da Operadora>",
 "enderecos":["rede.<domínio da Operadora>"],"administradores":["<e-mail>"]}
```

- `enderecos` (opcional): onde a área da rede abre (`/rede`). Vazio: em qualquer endereço do Elo.
- `administradores`: entram sempre, para a rede nunca ficar sem quem a administre;
  outros são incluídos na tela Administradores.
- As abas da planilha da rede (Instituicoes, Administradores, Registros) são criadas sozinhas no primeiro acesso.
- As instituições vêm só do cadastro da rede (as variáveis da R1 não são mais lidas).
- Instituição "em preparação" ou "suspensa": ninguém entra pelo endereço dela; a página explica.

## Organização no Google Drive
O Elo acha cada planilha pelo ID; os nomes servem só para as pessoas. Padrão: "Elo · dono · conteúdo".

```
Drive compartilhado "Elo · Operadora"        (da Operadora; vai para a empresa na transferência)
└── Elo · Rede de instituições               (variável REDE)

Drive compartilhado "Elo · <instituição>"    (um por instituição, no Workspace dela)
├── Elo · <instituição> · Núcleo
├── Elo · <instituição> · Auditoria
├── Elo · <instituição> · Orçamento
└── Elo · <instituição> · Folha de pagamento
```

- Drive compartilhado, não pasta pessoal: os arquivos são da instituição, não de quem os criou.
- Em cada Drive compartilhado, a conta de serviço do Elo é membro como Administrador de conteúdo.
- Mover uma planilha no Drive não muda o ID: nada a reconfigurar.

## Migração das variáveis para a rede
1. Com a R2 publicada, cadastrar a Apae Batatais em /rede com os mesmos dados das variáveis
   (domínio, IDs das planilhas, administradores iniciais) e o endereço atual de acesso.
2. Conferir e Ativar. Enquanto não há instituição ativa na rede, as variáveis continuam valendo.
3. Retirar da Netlify `DOMINIO`, `PLANILHAS`, `ADMINISTRADORES_INICIAIS`, `INSTITUICAO_NOME`,
   `INSTITUICAO_RAZAO_SOCIAL` (e `INSTITUICAO_CODIGO`, se existir) e publicar de novo.
   Ficam só as da Operadora: `GOOGLE_CONTA_SERVICO`, `GOOGLE_CLIENT_ID`, `SESSAO_SEGREDO` e `REDE`.

## Entregas
- **R1**: descoberta da instituição pelo endereço; planilhas, login e sessão por
  instituição; nome, domínio e dados iniciais vindos do cadastro (sem Apae
  Batatais fixa no código); página de endereço não cadastrado; demonstração.
- **R2**: planilha `rede` da Operadora, perfil Administração da rede, telas de cadastro e conferência.
- **R3**: guia de adesão, termo de adesão (LGPD) e roteiro de transferência da Operadora
  (detalhe na seção "R3", no fim deste documento; proposta #58).
- **R4**: pasta única por instituição; o Elo cria as próprias planilhas (ADR-018). Detalhe abaixo.

## R4 · Pasta única (aprovada em 08/11/2026; construída na proposta #53)

Decisão de arquitetura: ADR-018. Decisão da Diretoria (07/11/2026): um Drive compartilhado por
instituição, com membros restritos.

### O que muda para quem usa
- **Cadastro da instituição**: os campos de ID de cada planilha saem. Entra o campo **Link da
  pasta** (aceita o link copiado do Drive ou o ID). Abaixo dele, a lista das planilhas do Elo com a
  situação de cada uma ("Criada", com o botão **Abrir**, ou "Será criada ao preparar a estrutura").
- **Conferir** (sem gravar nada): a pasta existe, está num Drive compartilhado e a conta de
  serviço pode criar arquivos nela; aponta em português o que falta. Também avisa se alguma
  planilha já criada foi para a lixeira.
- **Automático ao salvar o link** (decisão da Diretoria, 07/11/2026): a Administração da rede só
  cadastra o link. Ao salvar, o Elo confere a pasta e, se estiver tudo certo, prepara a estrutura
  sozinho, sem outro clique. Se algo falhar, a tela mostra o motivo e o botão **Tentar de novo**.
- **Preparar estrutura** (o que roda sozinho): para cada planilha necessária (Núcleo, Auditoria e as dos apps ativos) e
  para a pasta de anexos:
  1. se o cadastro já tem o ID e o arquivo existe, usa;
  2. senão, procura na pasta um arquivo com a marca do Elo para aquela planilha e usa;
  3. senão, cria "Elo · <nome curto da instituição> · <nome da planilha>" na pasta.
  Grava os IDs no cadastro (auditoria com as colunas alteradas) e cria as abas, como hoje.
  Ao fim, mostra o que foi criado e o que já existia.
- **Preparar estrutura de todas** (decisão da Diretoria, 07/11/2026): continua sendo um botão da
  Administração da rede, usado depois de publicar um app novo ou uma mudança de abas. Faz o mesmo
  em todas as instituições ativas e em preparação.
- **Aviso de estrutura desatualizada**: na lista de instituições da Rede, cada instituição em que
  falta planilha, pasta ou aba aparece com o aviso "Estrutura desatualizada" e o que falta; no
  topo da tela, quantas instituições estão nessa situação.
- **Acompanhamento pela Administração da rede**: ao salvar o link e ao preparar uma ou todas, a
  tela mostra o resultado por instituição: planilhas criadas (com o botão **Abrir**), planilhas
  que já existiam, abas criadas e falhas com o motivo. O mesmo resumo fica no registro da Rede
  (auditoria), com data e quem preparou.
- **Só a Administração da rede prepara a estrutura** (decisão da Diretoria, 07/11/2026). A
  Administração da plataforma de cada instituição perde a tela Estrutura e fica com Acessos,
  Áreas e Serviços. Exceção: no Elo sem a Rede (uma instituição só), a tela Estrutura continua com
  ela, porque não há Administração da rede.

### Instituições já cadastradas
- A Apae Batatais informa a pasta. As planilhas atuais continuam valendo (os IDs já estão no
  cadastro), mesmo fora da pasta. Na primeira preparação, o Elo põe a marca nelas.
- Mover as planilhas atuais para a pasta é opcional e não muda nada (o ID não muda).

### Regras (com teste)
1. Rodar "Preparar estrutura" duas vezes não cria planilha duplicada.
2. O Elo cria planilhas só dentro da pasta da instituição em preparação; nunca usa planilha
   marcada de outra instituição.
3. Os IDs criados são gravados no cadastro da instituição, com auditoria (colunas, nunca valores).
4. O Elo nunca apaga nem move planilha ou pasta.
5. Pasta fora de Drive compartilhado ou sem permissão de criar: nada é criado e a conferência
   explica o que fazer.
6. A Administração da rede continua sem ver dados das instituições: criar planilha vazia e abas
   não lê conteúdo.

### Demonstração
O armazenamento em memória simula a pasta: na prévia, cadastrar uma instituição fictícia só com o
link e ver as planilhas aparecerem como "Criada" depois de "Preparar estrutura".

### Fica de fora da R4
- Conferir quem é membro do Drive compartilhado: é responsabilidade da TI da instituição
  (decisão da Diretoria, 07/11/2026), com orientação no guia e no termo de adesão da R3.
- Criar o próprio Drive compartilhado: a conta de serviço não pode criar drives no Google
  Workspace da instituição.

## Nomes da demonstração (proposta #72)

**Objetivo**: nenhuma tela da demonstração ou da prévia mostra "Apae Exemplo" nem "Apae Modelo".
**Para quem**: a Diretoria, ao conferir prévias. **Frentes**: regras e dados (configuração do
Núcleo, a pedido da proposta) e telas (um texto no cabeçalho da rede).

### O que muda
1. `INSTITUICOES_DEMONSTRACAO` (`src/nucleo/config.ts`): `nome` e `nomeCompleto` passam para os
   textos da tabela da seção "Demonstração". Os códigos (`exemplo`, `modelo`), domínios e
   unidades não mudam, para não quebrar sessões, rotas e testes.
2. `REDE_DEMONSTRACAO` ganha o campo opcional `nome` ("Instituição Operadora da Plataforma"),
   usado só na demonstração. No cabeçalho da Administração da rede
   (`src/app/(rede)/rede/layout.tsx`), em demonstração, o nome aparece como identificação da
   Operadora fictícia (no lugar de "Rede de instituições" na marca). Em produção nada muda.
3. A tela de entrada e o seletor de instituição da demonstração usam os novos nomes
   automaticamente (leem `nome`/`nomeCompleto`).
4. Qualquer outro texto da demonstração que diga "Apae Exemplo" ou "Apae Modelo" é trocado
   (hoje só `config.ts`; o Desenvolvedor confere com busca no código, manual e Ajuda).

### Regras (com teste)
1. A demonstração tem duas instituições com nomes diferentes entre si, e nenhum nome ou nome
   por extenso contém "Apae" (teste em `tests/nucleo/instituicoes.test.ts`, que hoje confere os
   nomes antigos).
2. Uma instituição fictícia continua sem ver a outra (testes existentes seguem verdes).
3. A Operadora fictícia tem nome sem "Apae"; com a variável `REDE` (produção) o cabeçalho não
   mostra nome de demonstração.
4. Nenhuma regra de acesso, permissão ou aba muda.

### Fica de fora
Instituições, Operadora e dados reais; domínios `exemplo.local`; dados fictícios de pessoas.

### Critérios de pronto (na prévia)
- A tela de escolha/entrada mostra "Instituição Operadora (fictícia)" e "Instituição Modelo
  (fictícia)"; em nenhuma tela aparece "Apae Exemplo" ou "Apae Modelo".
- A Administração da rede mostra "Instituição Operadora da Plataforma".
- Entrar numa instituição continua sem mostrar dados da outra.

### Entrega
Uma só, pequena. Não exige ADR (não muda a arquitetura).

### Decisões tomadas sozinho
- **Manter os códigos `exemplo`/`modelo`**: se a Diretoria quiser códigos novos, é uma troca
  simples, mas apareceria nos endereços da prévia.
- **Mostrar o nome da Operadora no cabeçalho da rede só na demonstração**: se for errado, é
  trocar um texto.
- **Nomes parecidos ("Instituição Operadora" e "Instituição Operadora da Plataforma")**: foram
  escolhidos pela Diretoria; se atrapalhar a conferência, renomear é uma troca de texto.

## R3 · Guia de adesão, termo de adesão (LGPD) e transferência da Operadora

Proposta #58. É **documentação, não código**: nenhuma tela, aba ou regra do Elo muda.
Decisões de arquitetura já registradas nas ADR-012 (Operadora, LGPD), ADR-018 (pasta única e
membros restritos) e ADR-019 (roteiro do quadro). Não exige ADR nova.

**Objetivo**: ter escritos, e conferidos com o sistema, os três documentos que faltam antes da
primeira instituição nova com dados reais. **Para quem**: a Diretoria (Operadora hoje), a TI e a
Diretoria de cada instituição que aderir e, no futuro, a empresa que assumir a Operadora.

### Os três documentos (todos em `docs/`)

| Documento | Arquivo | Quem lê |
| --- | --- | --- |
| Guia "Como trazer uma instituição para o Elo" | `docs/guia-adesao-instituicao.md` | TI e Diretoria da instituição; Administração da rede |
| Termo de adesão (modelo, LGPD) | `docs/termo-adesao.md` | Diretoria da instituição e da Operadora; assessoria jurídica |
| Roteiro de transferência da Operadora | `docs/transferencia-operadora.md` | Operadora de hoje e a empresa de amanhã |

### 1. Guia "Como trazer uma instituição para o Elo"
Em português simples, na ordem em que as coisas acontecem:
1. **Antes de começar**: o que a instituição precisa ter (Google Workspace com domínio próprio,
   alguém da TI, alguém da Diretoria para assinar o termo).
2. **Termo de adesão**: assinar antes de qualquer dado real.
3. **Endereço**: criar `elo.<domínio>` no DNS (CNAME); a Operadora inclui o endereço na Netlify e
   no login do Google.
4. **Drive compartilhado** "Elo · <instituição>" (ADR-018): criar o drive, incluir a conta de
   serviço como Gerente de conteúdo, copiar o link da pasta e enviar.
5. **Restringir os membros do Drive** (pedido da proposta): quem é membro vê todas as planilhas,
   inclusive a de Avaliação (dado sensível). A TI da instituição deixa como membros só a conta de
   serviço e uma ou duas pessoas da TI ou da Diretoria; a equipe usa só o Elo. O Elo não confere
   os membros: a responsabilidade é da TI da instituição, que também revisa a lista quando
   alguém sair.
6. **O que a Operadora faz**: cadastra, o Elo confere e prepara sozinho (R4), e a Operadora clica
   em **Ativar**.
7. **Primeiro acesso** do administrador inicial: cadastrar organização e acessos.
8. **Suspensão e saída**: os dados continuam no Drive da instituição; nada é apagado.
9. **Suporte**: espaço para o contato da Operadora (a Diretoria informa).

O guia segue "Passo a passo para uma instituição nova" e a R4 deste documento; onde divergir do
sistema, vale o sistema e o guia é corrigido. Quem redigir confere cada passo com a tela
Rede › Instituições e aponta no PR as melhorias de experiência de uso que encontrar.

### 2. Termo de adesão (modelo)
É um **modelo para a assessoria jurídica da Diretoria revisar**; o Elo não dá parecer jurídico.
Conteúdo mínimo, vindo de decisões já tomadas (ADR-012, 017, 018):
1. **Partes**: instituição (controladora) e Operadora (operadora, pela LGPD). Razão social, CNPJ,
   representantes e endereço ficam `[a preencher]`.
2. **Objeto**: uso do Elo; os dados ficam no Drive da própria instituição.
3. **Papéis LGPD** e obrigações do operador: tratar só conforme as instruções, sigilo,
   segurança, avisar incidente, apoiar direitos dos titulares, devolver ou eliminar ao fim.
4. **Segurança**: entrada só com e-mail do domínio; auditoria de leituras sensíveis e alterações
   (colunas, nunca valores); a Administração da rede **não vê** pessoas, folha nem orçamento.
5. **Drive compartilhado com membros restritos**: obrigação da TI da instituição (ver guia).
6. **Transferência internacional**: as funções do servidor rodam fora do Brasil; o termo
   registra isso (análise de LGPD pedida nas ADR-011 e ADR-017).
7. **Encarregado (DPO)** da instituição e da Operadora: `[a preencher]`. A definição do DPO da
   Apae Batatais é a pendência #69 e **não** é resolvida aqui.
8. **Custo**: rateio ou mensalidade `[a preencher]` (a ADR-012 deixa a Diretoria decidir).
9. **Suspensão, saída e troca da Operadora**: a empresa assume o papel nos termos, sem mudança
   para a instituição.
10. **A Apae Batatais** assina o termo como as demais instituições (ADR-012).

### 3. Roteiro de transferência da Operadora
Parte da tabela "Transferência para a empresa" da ADR-012, em passos com responsável e conferência:
1. **Código**: transferir a organização ou o repositório do GitHub.
2. **Quadro e automações do desenvolvimento**: seguir o roteiro "Migração do quadro na
   transferência do Elo" da **ADR-019** (só apontar, sem repetir), com `QUADRO_TOKEN`,
   `QUADRO_NUMERO`, `CLAUDE_CODE_OAUTH_TOKEN` e o usuário da Diretoria nos workflows.
3. **Publicação**: transferir o site da Netlify e conferir plano e créditos (ADR-019).
4. **Google Cloud**: transferir o projeto (conta de serviço, cliente OAuth, origens autorizadas),
   garantindo que a conta de serviço mantém o acesso aos Drives das instituições.
5. **Planilha da rede** e Drive "Elo · Operadora": transferir a propriedade.
6. **Variáveis da Netlify**: `GOOGLE_CONTA_SERVICO`, `GOOGLE_CLIENT_ID`, `SESSAO_SEGREDO`, `REDE`.
7. **Marca Elo e domínio da rede** em nome da empresa.
8. **Contratos**: termo novo ou aditivo com a empresa como Operadora; avisar cada instituição
   antes da troca.
9. **Conferência final**: cada instituição entra, a Administração da rede vê o cadastro,
   publicação e login funcionam.
10. A Apae Batatais passa a instituição usuária comum e perde o acesso de operadora.

O roteiro **nunca traz credenciais**: diz onde cada uma é gerada, não o valor (CLAUDE.md, regra 9).

### Regras (conferência por leitura, pois não há código)
1. Todo passo do guia existe na tela ou no processo descrito nesta especificação (R1, R2, R4).
2. Escrita sempre **Apae Batatais** (nunca "APAE"); exemplos usam instituições fictícias.
3. Nenhum documento traz dado real, e-mail de pessoa, ID de planilha ou credencial.
4. O guia orienta a restringir os membros do Drive (ADR-018).
5. O roteiro aponta para a ADR-019 no trecho do quadro e das automações.
6. O que depende da Diretoria fica `[a preencher]`; nada é inventado.

### Telas, manual e Ajuda
Nenhuma tela muda. Conforme "Manual e Ajuda", a R3 entrega o guia à parte e o termo; o manual em
PDF não muda.

### Fica de fora
- Parecer jurídico e assinatura de termos (assessoria da Diretoria).
- Definir o DPO (#69), o modelo de cobrança e o contato de suporte.
- Mudança de código, abas ou permissões; link do guia na tela Rede › Instituições (sugestão de
  melhoria para depois).
- Executar a transferência: aqui só se escreve o roteiro.

### Frentes
Sem trabalho de produção em telas nem em regras e dados. Só documentação em `docs/`; a habilidade
**infraestrutura** orienta os passos de Netlify, Google e GitHub do roteiro.

### Entrega
Uma só, pequena: três arquivos em `docs/`, ligados a partir deste documento. O PR de entrega
(`Entrega #58`) só mexe em documentos, então não tem prévia; a Diretoria confere lendo no PR.

### Critérios de pronto
- Os três arquivos existem em `docs/` e estão ligados a partir de `docs/especificacao-rede.md`.
- A Diretoria lê o guia de ponta a ponta e entende o que a TI da instituição faz e o que a
  Operadora faz.
- O guia tem a orientação de restringir os membros do Drive; o roteiro aponta para a ADR-019.
- Os campos `[a preencher]` estão listados no PR para a Diretoria decidir.

### Decisões tomadas sozinho
- **Documentos em `docs/`, não na tela Ajuda**: o público (TI, assessoria jurídica) está fora do
  Elo e o termo precisa circular em arquivo. Se preferir dentro do Elo, é uma entrega de tela a mais.
- **Termo como modelo com campos `[a preencher]`**: não invento DPO, custos nem dados das partes.
  O custo é preencher; o risco real é assinar sem revisão jurídica, por isso o aviso.
- **Roteiro do quadro por referência à ADR-019**, como a Diretoria pediu no comentário da issue.
- **Manual em PDF não muda**: o guia é documento à parte.

### Documentos entregues
- `docs/guia-adesao-instituicao.md` — guia "Como trazer uma instituição para o Elo".
- `docs/termo-adesao.md` — modelo do termo de adesão (LGPD).
- `docs/transferencia-operadora.md` — roteiro de transferência da Operadora.

## Assinatura, planos e controle de pagamento (proposta #357, especificado em 11/12/2026)

Decisão de arquitetura: ADR-048. Decisões da Diretoria de 11/12/2026 (na issue #357): sem gateway de
pagamento (a cobrança é feita por fora e a Administração da rede marca "pago" no Elo); sem período
grátis (a adesão exige o primeiro ciclo pago antes de ativar); público-alvo é qualquer OSC; tolerância
de 5 dias; preços a confirmar (não entram no Elo nesta fase).

**Objetivo**: a Rede passa a ter "plano" no cadastro da instituição: plano, ciclo, complementos,
vencimento e situação do pagamento. Marcar o pagamento calcula o próximo vencimento; passado o
vencimento sem pagamento, o Elo avisa e, depois da tolerância, suspende sozinho.
**Para quem**: Administração da rede (cadastra, marca pago, acompanha) e administradores da
instituição (veem o plano e o aviso de vencimento).

### Planos e apps

| Plano | Apps incluídos |
| --- | --- |
| Básico | Núcleo (sempre) + Requisições + Comunicação + Conhecimento |
| Intermediário | Básico + Orçamento |
| Avançado | Intermediário + Projetos + Parcerias + Talentos |
| Complementos (qualquer plano) | Avaliação, Educação, Saúde — cada um ligado e pago à parte |

O catálogo (plano → apps; apps setoriais) fica em código, em `src/nucleo/rede/planos.ts` (mudança
no Núcleo, pedida pela proposta). Preço **não** entra no catálogo nem no Elo (a confirmar pela Diretoria).

### Usuários e permissões
| Quem | O que pode |
| --- | --- |
| Administração da rede | Cadastra e altera a assinatura de cada instituição, marca pagamento, vê vencimentos e histórico. Permissão nova `rede.assinaturas.gerenciar`, só do perfil da Administração da rede |
| Administração da plataforma da instituição | Vê só o plano da própria instituição, o vencimento e o aviso (tela "Plano" na Administração); não altera nada nem vê pagamentos de outras |
| Demais perfis | Não veem a faixa de aviso nem o plano (decisão da Diretoria, 18/12/2026: a faixa é só da Administração da plataforma da instituição) |
| Sistema (rotina) | Envia avisos e suspende; registra auditoria com usuário `sistema` |

A Administração da rede continua sem ver dados das instituições (regra 4 da Rede): a assinatura é
cadastro da Operadora, não dado de pessoa atendida.

### Entidades (banco da rede, migração nova `0002_assinaturas` em `migracoes-rede`)
Declaradas com `definirTabela`, schema `rede`. Nada é apagado.

1. **`Assinaturas`** (uma ativa por instituição):
   `instituicao` (código), `plano` (`basico` | `intermediario` | `avancado`), `ciclo` (`mensal` |
   `anual`), `complementos` (lista de ids: `avaliacao`, `educacao`, `saude`), `vencimento` (data;
   vazio até o primeiro pagamento), `contato_cobranca` (e-mail, `sigilo: pessoal`),
   `suspensa_por_falta_de_pagamento` (sim/não), `aviso_vencimento_em` e `aviso_suspensao_em`
   (datas dos avisos já enviados, para não repetir), `observacao` (texto livre, sem dados pessoais).
2. **`Pagamentos`** (só inclusão): `instituicao`, `recebido_em` (data), `ciclo`, `plano` (como
   estavam), `valor_centavos` (opcional, informativo), `vencimento_anterior`, `novo_vencimento`,
   `registrado_por`. Corrigir um lançamento errado é um **estorno** (novo registro com o vencimento
   anterior restaurado), nunca edição.

Instituição sem linha em `Assinaturas` é **isenta**: funciona como hoje (todos os apps, sem
vencimento). É o caso da Apae Batatais e da demonstração até a Diretoria cadastrar o plano; a
migração não suspende nem esconde nada de ninguém.

### Regras de negócio (com teste)
1. **Situação do pagamento é calculada**, nunca gravada: `sem pagamento` (vencimento vazio),
   `em dia` (hoje ≤ vencimento − 1), `vence hoje`, `em tolerância` (1 a 5 dias após o vencimento),
   `vencida` (mais de 5 dias). Datas em horário de Brasília. Instituição isenta: `isenta`.
2. **Marcar pagamento** (`recebido_em` = hoje por padrão, pode ser data passada): novo vencimento =
   `recebido_em` + 30 dias (mensal) ou + 1 ano (anual), **a partir do vencimento atual se o
   pagamento chegou adiantado** (não perde dias), e a partir de `recebido_em` se já venceu ou é o
   primeiro. Grava `Pagamentos`, zera os avisos enviados e registra auditoria (colunas, nunca valores).
3. **Ativar** exige assinatura com o primeiro pagamento marcado; sem isso, o botão explica: "Marque
   o pagamento do primeiro ciclo antes de ativar". Não há período grátis. Instituição isenta ativa como hoje.
4. **Aviso no dia do vencimento**: a rotina (a cada 15 min, ADR-027) manda um e-mail ao
   `contato_cobranca`, do e-mail de envio da instituição (ADR-027), e liga a faixa de aviso para os
   administradores da instituição. Uma vez por vencimento (`aviso_vencimento_em`).
5. **Aviso antes da suspensão**: no último dia da tolerância (vencimento + 5 dias), segundo
   e-mail dizendo que a suspensão ocorre à meia-noite. Uma vez (`aviso_suspensao_em`).
6. **Suspensão automática**: com hoje > vencimento + 5 dias e sem pagamento, a rotina muda a
   instituição para `suspensa` (reaproveita `mudarSituacao`), marca `suspensa_por_falta_de_pagamento`
   e registra auditoria (`acao: alteracao`, `situacao`, motivo `falta_de_pagamento`, usuário `sistema`).
   Só atua em instituição `ativa` com assinatura; nunca em isenta nem em `preparacao`.
7. **Reativação**: marcar pagamento de instituição suspensa **por falta de pagamento** a reativa
   sozinho. Suspensão feita à mão pela Administração da rede nunca é desfeita por pagamento.
8. **Apps liberados** = apps do plano + complementos. App fora da lista some do menu, da busca,
   da agenda, das ligações entre apps e do resumo; abrir o endereço dele mostra "Este app não faz
   parte do plano da instituição" (sem dados). Vale também para as páginas públicas do Talentos.
   Os dados do app **não são apagados**: ao contratar de novo, tudo volta.
9. **Mudar de plano ou complemento** vale na hora, sem cobrança proporcional (a cobrança é por fora);
   registra auditoria. Núcleo (pessoas, acessos, auditoria, agenda) nunca sai.
10. **Rotina idempotente**: rodar duas vezes no mesmo dia não repete e-mail nem suspensão; a falha
    de uma instituição não impede as outras (padrão da rotina atual).
11. **Quem altera**: só a Administração da rede (permissão acima); teste de que a Administração
    da instituição e os demais perfis não alteram nem leem pagamentos.
12. Nenhum e-mail, tela, log ou auditoria traz valor cobrado ou dado de pessoa além do contato de cobrança.

### Telas

**1. Rede › Instituições (alterada)** — Administração da rede quer saber quem precisa de atenção.
- Primeira dobra: acima da lista, `Aviso` com a contagem "N em atraso · M vencem em 7 dias" (só
  aparece se N+M > 0); a lista ganha as colunas **Plano**, **Vencimento** e **Pagamento**
  (`Etiqueta` com texto: "Em dia", "Vence hoje", "Em tolerância", "Vencida", "Isenta", "Sem pagamento").
- Ação principal na linha: **Marcar pagamento** (abre `Janela` com a data de recebimento, o valor
  opcional e o resumo "Novo vencimento: dd/mm/aaaa"; um clique para confirmar). O botão **Ativar**
  fica desabilitado, com dica, enquanto não houver o primeiro pagamento.
- Estados: gravando (`BotaoEnviar`), gravou (`Notificacao` "Pagamento registrado. Novo vencimento:
  dd/mm/aaaa"), erro (mantém o que a pessoa digitou), sem permissão (a página não aparece).
- Celular: a tabela rola na horizontal; **Marcar pagamento** continua visível na primeira coluna.

**2. Cadastro da instituição, bloco "Plano e cobrança" (alterado)**: campos Plano, Ciclo,
Complementos (caixas), E-mail para avisos de cobrança e Observação. Rótulo sempre visível, dica
"Quem recebe o aviso de vencimento". Obrigatórios: plano, ciclo e e-mail. Se der erro, os campos
ficam como a pessoa digitou. Mudar de plano mostra antes "Estes apps deixam de aparecer: …" (confirmação
com `FormularioConfirmado`, pois some do menu da instituição).

**3. Rede › Instituições › Pagamentos (nova, uma página por instituição)**: histórico (data,
ciclo, plano, valor, vencimento antes e depois, quem registrou) com `TabelaDados`; botão **Estornar
último pagamento** (`FormularioConfirmado`: "O vencimento volta para dd/mm/aaaa. Esta ação fica registrada").
Vazio: `EstadoVazio` "Nenhum pagamento registrado. Marque o primeiro para poder ativar a instituição."

**4. Administração › Plano (nova, na instituição)**: só leitura: plano, apps incluídos, complementos,
vencimento e situação. Sem pagamentos nem valores. Texto de contato: "Para mudar de plano, fale
com a Administração da rede." (o contato real é informado pela Diretoria).

**5. Faixa de aviso (`Aviso`) no topo de toda a instituição**: aparece do dia do vencimento até a
regularização, só para a Administração da plataforma da instituição: "O plano vence hoje" /
"O plano venceu em dd/mm. O acesso será suspenso em dd/mm se o pagamento não for registrado."
Sem botão de pagar (não há gateway): diz com quem falar.

**6. Instituição suspensa**: a tela de suspensão existente ganha, quando o motivo é pagamento, o
texto "O acesso está suspenso por falta de pagamento. Os dados continuam guardados; ao regularizar,
o acesso volta sozinho." Nunca cita valores.

**Sugestões de melhoria (não incluídas; a Diretoria decide)**: aviso 7 dias antes de vencer;
relatório mensal de receita prevista; tabela de preços dentro do Elo; botão "Copiar mensagem de
cobrança" para a Administração da rede mandar por fora.

### Manual e Ajuda
O capítulo "Administração da rede" ganha "Planos e pagamento" (marcar pagamento, estorno, o que
acontece no vencimento); a Ajuda da Administração da plataforma ganha "Plano e vencimento".
Sem nomes de instituição reais nos textos.

### Fica de fora
- Gateway de pagamento, Pix, boleto, nota fiscal e conciliação bancária.
- Preços de plano e de complemento, desconto, cobrança proporcional e reembolso.
- Período grátis e plano gratuito.
- Autoatendimento: a instituição escolher ou trocar o plano sozinha.
- Limites por plano (número de usuários, armazenamento).
- Novos apps; só se muda **quais** apps cada instituição vê.

### Frentes
- **regras e dados**: tabelas `Assinaturas` e `Pagamentos`, migração `0002_assinaturas`, catálogo
  de planos, cálculo da situação e do vencimento, marcar/estornar, ativar com pagamento, tarefa
  da rotina para a **rede** (avisos e suspensão, em `rodarRotina`, separada das tarefas por
  instituição), lista de apps liberados por instituição na composição (`src/plataforma`) e o
  filtro dela em menu, busca, agenda, ligações e rotas dos módulos e do Talentos. Os módulos em si
  **não mudam** (regra 2: o filtro fica na plataforma).
- **telas**: itens 1 a 6 acima.
- **infraestrutura**: nenhuma variável nova; usa a `ROTINA_TOKEN` e o e-mail de envio já existentes.

### Entregas (sugestão; cada uma conferível na prévia)
1. **Assinatura e vencimento**: tabelas, migração, catálogo, bloco "Plano e cobrança", marcar
   pagamento, histórico e estorno, ativar exige pagamento, colunas na lista da Rede.
2. **Apps por plano**: lista de apps liberados filtra menu, busca, agenda, ligações e rotas;
   mensagem "app fora do plano"; tela Plano da instituição.
3. **Avisos e suspensão automática**: tarefa da rotina, e-mails, faixa de aviso, texto da suspensão,
   reativação ao pagar; manual e Ajuda.
Se a Diretoria preferir, cada entrega vira sub-issue (a ordem acima é a de construção).

### Demonstração
A instituição fictícia 1 fica isenta; a 2 vem com plano Intermediário, mensal, vencendo em 3 dias e um
complemento (Saúde). A rotina aceita a data "de hoje" injetada nos testes; na prévia, a Administração
da rede fictícia pode marcar pagamento e ver o vencimento mudar. Para ver o aviso e a suspensão, a
prévia tem uma instituição fictícia 3 já vencida há 3 dias (aviso) — o teste automatizado cobre os 5 dias.

### Critérios de pronto (na prévia)
- Cadastrar plano numa instituição fictícia em preparação: **Ativar** fica bloqueado; marcar o
  primeiro pagamento libera e mostra o vencimento (+30 dias no mensal, +1 ano no anual).
- Marcar pagamento antecipado soma ao vencimento atual; estornar devolve o vencimento anterior.
- Instituição fictícia com plano Básico não mostra Orçamento, Projetos, Parcerias nem Talentos
  no menu, na busca e na agenda; abrir o endereço dá "fora do plano".
- Instituição vencida mostra a faixa de aviso aos administradores e, passados 5 dias, a rotina a suspende
  com o texto de falta de pagamento; marcar pagamento a reativa.
- Instituição isenta se comporta como hoje.

### Decisões tomadas sozinho (com o custo se estiverem erradas)
- **Sem assinatura = isenta** (Apae Batatais continua como hoje). Errada: alguém usa de graça sem
  querer; custo é cadastrar o plano depois.
- **Pagamento adiantado soma ao vencimento atual** (a proposta diz "hoje + 30 dias"). Errada: a
  Diretoria quer exatamente hoje + 30; é trocar uma linha da regra 2 e o teste.
- **Tolerância**: aviso no vencimento, segundo aviso no 5º dia, suspende no 6º dia (hoje > vencimento + 5).
- **Aviso por e-mail ao contato de cobrança e faixa na tela**, só para a Administração da instituição.
- **Estorno em vez de edição** de pagamento (nada é apagado). Custo: um clique a mais.
- **Cada app setorial é um complemento separado**; Avaliação, Educação e Saúde não dependem entre si.
- **Plano mais baixo não apaga dados**: o app some e os dados ficam guardados.
- **Valor do pagamento é opcional e só informativo**, já que os preços estão a confirmar.
- **Reativação automática só para suspensão por falta de pagamento.**
- **Rotina existente a cada 15 min faz o trabalho** (sem agendador novo); o aviso pode atrasar alguns minutos.

## Manual: área da Rede e configuração do e-mail de envio (proposta #383, especificado em 16/12/2026)

### Objetivo e para quem
Hoje o manual (Ajuda, Suporte › Ajuda, e o PDF gerado dela, ADR-040) não ensina a área da Rede, e o passo a
passo do e-mail de envio só existe em `docs/guia-adesao-instituicao.md` (seção 6b), documento interno.
Esta entrega faz quem **administra a rede** criar a instituição, criar e atualizar o banco e configurar o
e-mail de envio **só com o manual**, e dá a quem administra o **Google Workspace** da instituição uma
mensagem pronta para encaminhar ao superadministrador. Não muda regra, tela de produção nem dado: só texto.

### Decisão da Diretoria (comentário de 16/12/2026 na issue)
O assunto sobre o e-mail de envio traz, como exemplo, a **mensagem-modelo** para a instituição encaminhar a
quem é superadministrador do Google Workspace (quem administra o Elo na instituição pode não ter essa
conta, e só um superadministrador cadastra a delegação no domínio). Na tela, os campos ficam entre
colchetes: `[nome]`, `[nao-responda@dominio-da-instituicao]`, `[número informado pela administração do Elo]`,
`[seu nome]`. Nunca nome real de instituição, domínio ou pessoa. O texto da mensagem é o do comentário
da issue, sem mudar o sentido.

### Usuários e permissões
- Nenhuma permissão, aba, gravação ou auditoria nova.
- O assunto novo aparece **sempre no manual completo** (`/ajuda/manual`, qualquer pessoa logada) com
  "Para: Administração da rede". Na Ajuda de instituição (`/ajuda`) **não aparece**: ninguém numa instituição
  tem permissão de rede (a área da Rede é outro layout e outro endereço, ADR-012).
- Para a Administração da rede conseguir ler, a área da Rede ganha uma página de leitura `/rede/ajuda`
  (só administradores da rede logados, como o resto de `(rede)`) que mostra o **mesmo** assunto, tirado da
  mesma fonte (`montarAssuntos`), sem texto duplicado.

### Conteúdo do assunto "Administração da rede: instituições, banco e e-mail de envio"
Escrito no estilo dos assuntos existentes (passos curtos, do ponto de vista de quem usa; botões entre aspas
como estão na tela). Seções:

1. **Criar a instituição e o banco.** Cadastrar a instituição (começa em preparação), colar o link da pasta
   de anexos, **Conferir** › **Criar banco** (se falhar, a tela mostra o motivo; use **Tentar de novo**).
2. **Atualizar banco e Aplicar atualização, quando e por quê.** Depois de **cada publicação** do Elo, o banco
   de cada instituição **não se atualiza sozinho**. Sintoma: a instituição mostra "O Elo está sendo
   atualizado". Resolver: **Atualizar banco** (se a linha pedir) e depois **Aplicar atualização** (ou
   **Aplicar atualização em todas**); quem estava usando sai e entra de novo. Nada é apagado.
3. **E-mail de envio.** (a) O que é e por que só de um endereço institucional `nao-responda@`; sem ele o Elo
   funciona igual, mas não envia aviso e o cadastro de candidatos fica recusado. (b) **Quem é superadministrador
   do Google Workspace faz uma vez** (com a mensagem-modelo abaixo): delegação em todo o domínio com o ID do
   cliente da conta de serviço do Elo e o único escopo `gmail.send`; conferir que o endereço é **usuário** (não
   grupo), ativo, com licença e Gmail ativado. (c) **A Administração da rede faz**: em Instituições › Alterar,
   preencher **E-mail de envio** (do domínio da instituição) e salvar; clicar em **E-mail de teste**; o teste
   chega só para quem clicou. (d) Tabela "Mensagem da tela › o que significa › o que fazer" (ver regra 4).
   (e) **Onde achar o ID do cliente:** Google Cloud › IAM e administrador › Contas de serviço › a conta de
   serviço do Elo › **ID exclusivo** (número). A Administração da rede passa esse número à instituição.
4. **Mensagem-modelo** para o superadministrador, em bloco destacado com o botão **Copiar mensagem**
   (ver Telas), com o texto da decisão da Diretoria.

### Regras (com teste, em `tests/plataforma/ajuda-manual.test.ts` ou arquivo irmão)
1. O assunto existe em `montarAssuntos`, com `id`, `titulo`, `resumo`, `conteudo` e um campo novo
   `somenteRede: true`: o campo faz o "Para:" dizer "Administração da rede" (hoje, sem `permissoes`, o
   "Para:" diria "todos os perfis", o que seria errado aqui) e exclui o assunto da Ajuda de instituição.
2. **Ajuda ⊆ manual** continua valendo (regra 3 da ADR-040): o assunto está no manual, não na Ajuda de
   nenhum perfil de instituição.
3. **Cobertura**: a regra de cobertura de telas ganha as ações da Rede **Criar banco, Atualizar banco, Aplicar
   atualização, Conferir, E-mail de teste**: o teste falha se o texto do assunto não citar cada rótulo, e
   falha se o rótulo mudar em `src/app/(rede)/rede/page.tsx` sem mudar no manual.
4. **Cada mensagem de erro do e-mail de envio está no manual.** O teste lê as mensagens de
   `src/nucleo/email/email.ts` (Google não autorizou; Gmail API não ativada; Gmail recusou o envio 401/403;
   limite diário; 400) e de `src/plataforma/email.ts` (falta e-mail de envio, endereço fora do domínio) e exige
   uma linha para cada uma na tabela do assunto.
5. **Mensagem-modelo sem nomes próprios**: os únicos campos variáveis são os quatro entre colchetes acima; o
   teste existente `sem-nomes-proprios` cobre o resto.
6. **`/rede/ajuda`**: sem administrador logado, vai para a entrada da rede; com administrador, mostra o
   assunto; e o texto é igual ao do manual (mesma função).
7. Texto de **grupo**: o manual diz que o endereço de envio **precisa ser um usuário**; um grupo não serve
   (ver "Pontos a conferir antes de publicar").

### Telas
- **Quem usa e o que quer**: quem administra a rede quer criar e configurar uma instituição sem ajuda;
  quem administra o Workspace quer entregar um pedido pronto ao superadministrador. Caminho mais curto: na
  área da Rede, **Manual da rede** (link novo no cabeçalho ou ao lado de "Como trazer uma instituição para o
  Elo") → assunto → seção. Para a instituição: Ajuda › Manual completo › assunto › **Copiar mensagem** (3 cliques).
- **Primeira dobra de `/rede/ajuda`**: título do assunto, resumo e o índice das quatro seções (âncoras);
  ação principal: ler a seção "E-mail de envio". Botão secundário **Voltar para a Rede**. Componentes de
  `src/ui/`: `CabecalhoPagina`, `LinkBotao`, `Aviso` (para "Sem esse endereço o Elo não envia e-mail") e `Botao`
  para **Copiar mensagem**; nenhuma peça nova no Núcleo. A cópia usa a área de transferência do navegador
  (`navigator.clipboard`, já usada em `src/modulos/comunicacao`); é um componente de cliente pequeno dentro
  da pasta da Ajuda.
- **Estados**: a mensagem-modelo é texto fixo, então não há vazio nem gravação. Ao clicar em **Copiar
  mensagem**, o botão diz "Copiada" por alguns segundos. Se o navegador recusar a cópia, aparece "Não foi
  possível copiar; selecione o texto e use Ctrl+C", e o texto continua selecionável. Sem permissão: quem não
  é administrador da rede em `/rede/ajuda` é levado à entrada da rede (comportamento atual de `(rede)`).
- **Mensagem-modelo na impressão do manual**: o bloco não quebra no meio da página e o botão não sai no papel.
- **Celular e teclado**: coluna única; o botão **Copiar mensagem** em largura total; ordem de foco: índice,
  seções, botão. A tabela de mensagens vira lista de cartões em largura de celular.
- **Textos**: nenhum nome de instituição, domínio ou pessoa; usar "instituição", "Administração da rede",
  "Operadora" só como já aparece na tela.

### Documentos
- `docs/guia-adesao-instituicao.md`, seção 6b: trocar "Crie o usuário (ou grupo com envio permitido)" por
  "Crie o **usuário**" (não grupo), citar o superadministrador e apontar o assunto do manual como a versão
  atual; manter o guia coerente com o manual.
- `docs/manual/README.md`: citar o assunto novo e a página `/rede/ajuda`.

### Fica de fora
- Mudar mensagens de tela do produto (decisão de 15/12/2026 da Diretoria de **não** registrar agora): "O Elo
  está sendo atualizado" que diz "tente em alguns minutos" (só **Atualizar banco** resolve); a publicação não
  atualizar o banco sozinha; a mensagem de cadastro indisponível ao candidato; a tela **Conferir** não avisar
  a falta do e-mail de envio. Entram no manual como **aviso de uso** (seção 2 e 3), não como mudança de tela.
- Vídeos, capturas de tela, tradução, busca na Ajuda.
- Testar o envio com grupo no Google (ver abaixo).

### Frentes
`telas` (assunto, `/rede/ajuda`, botão de copiar) e `regras e dados` (testes das regras 1 a 6). Nada de
infraestrutura. Uma entrega única, pequena, conferível na prévia.

### Pontos a conferir antes de publicar
- **Grupo não serve de remetente:** na delegação no domínio, a conta de serviço age "como" um **usuário** do
  domínio; grupo não é usuário e o Google recusa. Isso não foi testado no Elo. O Desenvolvedor confere na
  documentação do Google antes de escrever o texto; se a documentação não for clara, o manual diz "use um
  usuário" (o que funciona) e **não** afirma que grupo falha.
- **Nomes dos menus do Admin do Google** (Segurança › Acesso e controle de dados › Controles de API ›
  Gerenciar delegação em todo o domínio; Diretório › Usuários) e do Google Cloud (IAM e administrador ›
  Contas de serviço › ID exclusivo) mudam de tempos em tempos: conferir na documentação do Google no dia da
  entrega e anotar a data no assunto ("conferido em <data>").
- Confirmar que a delegação em todo o domínio exige superadministrador.

### Critérios de pronto (na prévia)
1. Em `/ajuda/manual`, o assunto da Rede aparece no índice com "Para: Administração da rede".
2. Na área da Rede, o link do manual abre `/rede/ajuda` com o mesmo texto.
3. **Copiar mensagem** copia o texto, com os quatro campos entre colchetes e sem nome real.
4. Cada botão da tela da Rede (**Criar banco**, **Atualizar banco**, **Aplicar atualização**, **Conferir**,
   **E-mail de teste**) está explicado, e cada erro do e-mail de teste tem a linha "o que fazer".
5. O guia de adesão não fala mais de "grupo com envio permitido".

### Decisões tomadas sozinho (com o custo se estiverem erradas)
1. **Página `/rede/ajuda` na área da Rede**, em vez de só o assunto no manual de instituição. Motivo: quem
   administra a rede não tem login numa instituição e não alcançaria o manual. Se a Diretoria preferir só o
   manual, basta tirar a página e o link (custo baixo, uma página).
2. **Assunto único** com quatro seções, e não quatro assuntos. Mais fácil de achar e de imprimir; se ficar
   longo, dividir depois (custo baixo).
3. **Campo `somenteRede`** na estrutura dos assuntos, em vez de inventar uma permissão de rede. Evita mexer no
   Núcleo e nos perfis; custo baixo se a Diretoria quiser uma regra de visibilidade diferente.
4. **Botão Copiar mensagem**, não pedido na issue; é sugestão de experiência de uso que cabe nesta entrega.
   Se a Diretoria não quiser, o bloco fica só selecionável.
5. **As melhorias de tela do dia 15/12 ficam fora**, como a Diretoria decidiu; o manual só avisa o que a
   pessoa deve fazer. Custo: o usuário ainda vê a mensagem "tente em alguns minutos" sem ser orientado pela tela.
6. **Sem ADR:** não muda arquitetura, só amplia a fonte única do manual (ADR-040) com um campo e uma página.

## Tabela de Instituições sem rolagem lateral (#422, especificado em 19/12/2026)

**Objetivo.** Na tela Instituições (`/rede`), a tabela deve caber numa tela comum (1366px) sem rolagem
lateral. **Para quem:** a Operadora (administração da rede).

**Situação encontrada no código** (a issue cita `w-72` e 4 ações; o código hoje já tem `w-96` e até 7 ações):
a coluna de ações (`src/app/(rede)/rede/page.tsx`) tem `largura: 'w-96'` (24rem), mas o conteúdo fica numa
linha só (`whitespace-nowrap`) e pode ter: "Marcar pagamento", "Plano", "Pagamentos", "Conferir", ✎ Alterar,
"E-mail de teste" e "Suspender"/"Ativar", ou seja, cerca de 40rem. Ela empurra a tabela para além da tela.

**Permissões e dados:** nada muda (mesmas ações, mesmos perfis, sem tabela nova, sem auditoria nova).

### Telas

- **Quem usa e o que quer:** a Operadora quer ver todas as instituições e agir em uma delas. Caminho:
  mesmo número de cliques de hoje; só deixa de rolar para o lado para achar o botão.
- **Coluna de ações em duas linhas.** O contêiner das ações passa a poder quebrar linha (`flex-wrap`, sem
  `whitespace-nowrap` no contêiner; cada botão continua sem quebrar o próprio texto). A coluna mantém a
  largura fixa, de modo que as ações usadas com mais frequência ficam na primeira linha e as demais descem:
  1ª linha "Marcar pagamento", "Plano", "Pagamentos"; 2ª linha "Conferir", ✎ Alterar, "E-mail de teste",
  "Suspender"/"Ativar". Largura da coluna: `w-72` (18rem), que comporta 3 botões por linha. Se a ordem natural do
  código gerar quebra diferente, vale a ordem acima (ordem dos elementos no código).
- **Demais colunas:** Domínio e Endereços podem quebrar linha dentro da célula (hoje o texto longo também
  alarga a tabela). Sem mudança nos rótulos.
- **Componentes de `src/ui/`:** os mesmos (`TabelaDados`, `LinkBotao`, `FormularioConfirmado`). **Não se mexe
  no `TabelaDados`** (decisão da Diretoria): o ajuste é só na largura e no arranjo desta tela.
- **Estados:** inalterados (vazio, gravando, erro e sem permissão seguem como estão).
- **Celular e teclado:** em celular a tabela pode rolar na horizontal (comportamento do componente); a ordem
  de Tab continua a ordem visual (esquerda→direita, linha 1 depois linha 2).
- **Sugestão de experiência de uso (não incluída):** mover "E-mail de teste", "Suspender" e "Ativar" para um
  menu "Mais ações" deixaria uma linha só; exigiria componente novo no Núcleo (menu), por isso fica fora.

### Regras (com teste)

1. Na tela Instituições, o contêiner das ações permite quebra de linha e cada botão não quebra o próprio texto.
2. A coluna de ações usa largura `w-72` e todas as ações existentes continuam presentes, para cada situação
   (preparação, ativa, suspensa), com e sem assinatura, com e sem remetente de e-mail.
3. Teste de renderização da página (como os de `tests/plataforma/`) confere essas classes e que nenhuma ação
   sumiu; conferência de que não há rolagem lateral é feita na prévia, a 1366px.

### Fica de fora

Mudar `TabelaDados`; novo componente de menu; qualquer outra tela da rede.

### Frentes

`telas`.

### Critérios de pronto

- [ ] Na prévia, a 1366px, `/rede` com os dados da demonstração não tem rolagem lateral.
- [ ] Todas as ações continuam acessíveis (Marcar pagamento, Plano, Pagamentos, Conferir, Alterar, E-mail de
      teste, Suspender/Ativar) e a confirmação de cada uma abre como antes.
- [ ] `npm run verificar` e `npm run build` verdes.

### Decisões tomadas sozinho

1. **Duas linhas em vez de só alargar:** com 7 ações, alargar a coluna a ~40rem deixaria a tabela larga demais
   mesmo em tela grande. Custo se errado: botões em duas linhas ficam mais altos; basta voltar a uma linha e
   alargar.
2. **Sem menu "Mais ações"**, para não criar componente no Núcleo. Custo: continua com muitos botões visíveis.
3. **Sem ADR:** é ajuste de largura, não decisão de arquitetura.

### Decisões da Diretoria na conferência (19/12/2026)

1. **Duas linhas**, como proposto; o menu "Mais ações" fica de fora.
2. **Ordem proposta:** 1ª linha "Marcar pagamento", "Plano", "Pagamentos"; 2ª linha "Conferir", ✎ Alterar,
   "E-mail de teste", "Suspender"/"Ativar".

### Ajuste na conferência da entrega (19/12/2026, PR #426)
A Diretoria pediu a correção ao ver, a 1366px, as ações em 4 linhas (a quebra automática não respeitava a ordem combinada).
Ficou assim: as duas linhas são fixas no código (cada uma sem quebra interna); a coluna de ações passa a `w-80`; os botões
"E-mail de teste", "Suspender" e "Ativar" usam o tamanho pequeno, como os da 1ª linha; e a coluna **Endereços começa oculta**
(continua disponível em "Colunas"; ela sai de vez com a proposta #424). Sem isso, a 1ª linha (três botões) não cabia a 1366px.
