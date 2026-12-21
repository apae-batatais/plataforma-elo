# Como trazer uma instituição para o Elo

Guia para a TI e a Diretoria de uma Apae (ou outra entidade) que vai passar a usar o Elo.
"Instituição" é quem usa o Elo; "Operadora" é quem o mantém (hoje a Apae Batatais). Os exemplos usam
uma instituição fictícia, a "Instituição Modelo", com o domínio `modelo.exemplo.org.br`.

Os dados da instituição ficam no Google Drive **dela**. A Operadora não vê pessoas, folha nem
orçamento da instituição.

## Visão geral

| # | Etapa | Quem faz |
| --- | --- | --- |
| 1 | Conferir o que é preciso ter | Instituição |
| 2 | Assinar o termo de adesão | Diretoria da instituição e da Operadora |
| 3 | Endereço de acesso (único, nada a criar) | Operadora |
| 4 | Criar o Drive compartilhado e enviar o link | TI da instituição |
| 5 | Restringir os membros do Drive | TI da instituição |
| 6 | Cadastrar, conferir e ativar | Operadora |
| 7 | Primeiro acesso | Administrador inicial |

## 1. Antes de começar
- Google Workspace com **domínio próprio** (e-mails como `nome@modelo.exemplo.org.br`). Só e-mails
  desse domínio podem entrar pela opção "Entrada pelo domínio"; outros e-mails (inclusive contas
  pessoais do Google) entram se a Administração da plataforma os cadastrar em Acessos.
- Uma pessoa da **TI** (ou quem cuide do domínio e do Google Workspace).
- Uma pessoa da **Diretoria** para assinar o termo e indicar o(s) administrador(es) inicial(is).

## 2. Termo de adesão
Assine o termo (`docs/termo-adesao.md` é o modelo) **antes de qualquer dado real** entrar no Elo.
A instituição é a controladora dos dados (LGPD) e a Operadora, a operadora.

## 3. Endereço
Todas as instituições entram pelo **mesmo endereço do Elo** (ADR-052); a instituição não cria DNS nem
domínio próprio para o Elo. Depois do login com o Google, o Elo descobre a instituição da pessoa pelo
registro central da rede, que é atualizado quando a Administração da plataforma dá o acesso. Quem tem
mais de uma instituição escolhe e troca pelo menu da pessoa. A Operadora informa o endereço.

## 4. Drive compartilhado da instituição (só fotos, vídeos e currículos)
Os dados do Elo ficam num **banco de dados** (Postgres, ADR-042), criado pela Operadora para a
instituição. O Google Drive serve só para os **arquivos** (fotos e vídeos das requisições e currículos),
num **Drive compartilhado** da instituição (ADR-018).
1. No Google Drive, crie um Drive compartilhado chamado **"Elo · <nome da instituição>"**.
2. Inclua a **conta de serviço do Elo** como membro com a função **Gerente de conteúdo**. A
   Operadora informa o e-mail da conta de serviço.
3. Copie o link da pasta e envie à Operadora. O Elo cria sozinho a pasta de anexos dentro dela.

> **Instituição sem Google Workspace (ADR-053):** esta etapa e o e-mail de envio são opcionais. Sem pasta, o Elo funciona
> normalmente, mas sem fotos, vídeos, currículos enviados e anexos; sem e-mail de envio, os avisos aparecem só dentro do Elo.
> Quando a instituição tiver Workspace, a Operadora informa a pasta e usa "Aplicar atualização".

## 5. Restringir os membros do Drive (muito importante)
**Quem é membro do Drive compartilhado vê os arquivos dele**, como fotos de requisições e
currículos. O Elo **não confere** quem é membro: isso é responsabilidade da TI da instituição
(ADR-018). Os dados de pessoas atendidas, de folha e de orçamento **não** ficam no Drive: ficam no
banco, e só o Elo, com as permissões de cada pessoa, os lê.

- Deixe como membros apenas a **conta de serviço do Elo** e **uma ou duas pessoas** da TI ou da
  Diretoria.
- A equipe **não** precisa ser membro: ela usa só o Elo, que aplica as permissões de cada pessoa.
- Revise a lista de membros **sempre que alguém sair** ou mudar de função.
- Não compartilhe o Drive por link aberto.

## 6. O que a Operadora faz
Na área da rede (Rede › Instituições), a Administração da rede:
1. **Cadastra** a instituição (fica "em preparação"): nome, razão social, domínio dos e-mails,
   administradores iniciais (e-mail de qualquer domínio), unidades iniciais e, se houver, o link da pasta (opcional). Ao salvar, o Elo confere
   a pasta e cria a pasta de anexos.
2. Usa **Conferir**, que testa sem gravar e diz em português o que falta; clica em **Criar banco**
   (o Elo cria o banco da instituição e grava a configuração inicial) e, depois de cada versão nova
   do Elo, em **Atualizar banco** (se pedir) e **Aplicar atualização**.
3. Com tudo em dia, clica em **Ativar**. A partir daí a equipe entra pelo endereço único do Elo.

## 6b. E-mail de envio (opcional, ADR-027)
O Elo pode enviar avisos por e-mail, sempre de um endereço institucional do tipo `nao-responda@<domínio>`
(nunca da conta pessoal de alguém). Sem esse endereço, o Elo funciona igual, só sem e-mail.

**Quem administra o Google Workspace da instituição faz uma vez:**
1. Crie o **usuário** `nao-responda@<domínio>` (ativo, com licença do Workspace e Gmail ativado). Use usuário,
   não grupo. Quem faz a delegação (passo 3) precisa ser **superadministrador** do Google Workspace; se quem
   administra o Elo na instituição não for, use a mensagem-modelo do manual.
2. No Google Cloud do Elo, ative a **Gmail API** (a Operadora faz isso uma vez para a rede).
3. No Admin do Google Workspace: Segurança › Acesso e controle de dados › Controles da API ›
   **Delegação em todo o domínio** › Adicionar. Informe o **ID do cliente** da conta de serviço do Elo
   (a Operadora informa) e o único escopo `https://www.googleapis.com/auth/gmail.send`.
   O Elo nunca recebe a senha de ninguém.

A versão atual deste passo a passo, com as mensagens de erro do E-mail de teste e a mensagem pronta para o
superadministrador, está no manual (assunto "Administração da rede", em `/rede/ajuda` e em `/ajuda/manual`).

**A Operadora faz:** na área da rede, em Instituições › Alterar, preenche **E-mail de envio** (precisa ser do
domínio da instituição) e salva; depois clica em **E-mail de teste** na linha da instituição. O teste chega
só para quem clicou. Se falhar, a mensagem diz o que conferir.

## 7. Primeiro acesso
O administrador inicial entra pelo `elo.<domínio>` com o e-mail da instituição, cadastra a
organização (unidades, áreas, serviços) e os acessos da equipe.

## Suspensão e saída
- Se a instituição for **suspensa**, ninguém entra, mas os dados continuam no banco dela.
- Se a instituição **sair**, os dados são dela: a Operadora entrega os dados do banco e os arquivos do
  Drive, retira o endereço e o compartilhamento com a conta de serviço. Nada é apagado pelo Elo.
- Se a Operadora mudar (por exemplo, para uma empresa), nada muda para a instituição além do termo
  (ver `docs/transferencia-operadora.md`).

## Suporte
Contato da Operadora: **[a preencher pela Diretoria]**.

## Para a Operadora: como este guia foi conferido
Cada passo foi conferido com `docs/especificacao-rede.md` e com a tela Rede › Instituições (botões
**Conferir**, **Criar banco**, **Aplicar atualização**, **Ativar**, **Suspender**). Onde divergir do sistema, vale o
sistema e este guia é corrigido.
