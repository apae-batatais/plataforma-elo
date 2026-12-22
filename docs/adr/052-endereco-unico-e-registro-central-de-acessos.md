# ADR-052 · Endereço único de acesso e registro central de acessos

- Situação: proposta (aguarda aprovação da Diretoria)
- Data: 2026-12-19
- Nota (#436, ADR-054): o caminho `/i/<código>/talentos` passou a `/i/<código>/talentos-vagas`; o restante vale como está.
- Substitui, no que diz respeito à descoberta da instituição e ao login, o ADR-012 ("Descoberta", "Endereço" e "Login").
- Complementa: ADR-041 (login público de candidatos), ADR-042 (banco por instituição). Proposta #424.

## Contexto
Pelo ADR-012, cada instituição acessa o Elo por um endereço do próprio domínio (`elo.<domínio>`), e o servidor descobre
a instituição pelo endereço. Isso exige que a TI da instituição crie um registro de DNS e que a Operadora inclua o
endereço na Netlify e no cliente OAuth do Google antes da primeira entrada. Para instituições pequenas, sem TI, essa etapa
atrasa a adesão. Hoje só há uma instituição real cadastrada, então a troca custa pouco agora e custaria mais depois.

A Diretoria decidiu (proposta #424): um **único endereço** para todas; descoberta da instituição **depois do login**, por um
**registro central** na Rede; tela de escolha só quando a pessoa tem mais de uma instituição; **troca sem sair**;
**substituição** do acesso por endereço próprio, sem manter os dois caminhos.

## Decisão
1. **Um endereço só.** A Operadora define o endereço único na variável `ENDERECO_DO_ELO`. Pedido que chegar por outro
   endereço (por exemplo, o antigo `elo.<domínio>` que ainda aponte para o site) recebe redirecionamento permanente para o
   endereço único, mantendo caminho e parâmetros. Isso preserva favoritos e links de e-mail antigos sem DNS novo.
2. **A instituição vem da sessão, não do endereço.** A sessão assinada (ADR-012) já leva o código da instituição; passa a
   ser a única fonte de `instituicaoAtual()` em produção. Sem sessão, a pessoa só vê a entrada, a escolha e as telas
   públicas. A demonstração continua escolhendo a instituição pelo cookie (ADR-012).
3. **Registro central de acessos** no banco da Operadora: tabela `rede.acessos` (e-mail, instituição, origem, situação). É só
   um **índice de descoberta**: diz *em quais instituições aquele e-mail pode tentar entrar*. Quem decide o acesso, o perfil
   e o escopo continua sendo a tabela de usuários **da própria instituição** (regra 4 do Elo: o banco é só armazenamento;
   regras na camada de aplicação). Uma pessoa só entra na instituição se o registro a lista **e** a instituição a reconhece.
4. **Como o registro é preenchido:**
   a. *Por domínio*: instituição com a opção "Entrada pelo domínio de e-mail" ligada e `dominio` cadastrado vale para todo
      e-mail daquele domínio (sem linha no registro).
   b. *Por cadastro*: quando a Administração da plataforma da instituição concede acesso a um e-mail (tela Acessos, que já
      existe), o Elo grava também a linha no registro central; ao encerrar o acesso, encerra a linha. Nenhum passo a mais
      para ninguém.
   c. *Administradores iniciais*: os e-mails informados no cadastro da instituição (de qualquer domínio) são gravados no
      registro ao salvar o cadastro; quem sai da lista tem a linha encerrada. Assim a instituição sem domínio próprio tem
      como o primeiro administrador entrar (decisão da Diretoria na conferência de 19/12/2026).
5. **Login Google sem restrição de domínio no botão.** O servidor continua conferindo assinatura, destinatário e e-mail
   verificado. O domínio (`hd`) deixa de ser exigido do login em geral: vale (a) para a regra "entrada pelo domínio" (só
   conta quando o `hd` do Google é o domínio da instituição, o que impede conta pessoal fingir domínio) e (b) nunca para
   o registro por cadastro, que se apoia no e-mail verificado.
6. **Escolha e troca.** Depois do login: nenhuma instituição possível → mensagem de "sem acesso"; uma → entra direto; mais de
   uma → tela de escolha. Quem tem mais de uma troca pelo menu da pessoa, sem novo login do Google: o servidor refaz a
   conferência (registro + usuário ativo na instituição) e emite nova sessão.
7. **Telas públicas do Talentos (ADR-041) levam a instituição no caminho:** `/i/<código>/talentos/...`. O endereço público de
   vagas de cada instituição passa a ser esse. O cookie de candidato é por instituição.
8. **O Elo deixa de usar o campo `enderecos` do cadastro da instituição.** A coluna não é apagada (nada é apagado); fica
   sem uso e a tela do cadastro deixa de mostrá-la. O endereço da área da Rede (`REDE.enderecos`) é independente e não muda.

## Alternativas descartadas
- *Subdomínio por instituição* (`<código>.elo…`): exigiria curinga de DNS e certificado e deixaria o código visível na
  entrada; o caminho `/i/<código>` dá o mesmo sem infraestrutura nova.
- *Consultar o banco de todas as instituições a cada login, sem registro central*: lento (bancos que dormem) e vaza
  a existência de uma instituição para outra; a Diretoria pediu o registro central.
- *Manter o acesso por endereço próprio junto com o único*: fora do combinado (substituição).

## Consequências
- Adesão de instituição nova = cadastro na Rede + primeiro login. Sem DNS, sem Netlify, sem origem nova no Google.
- O cliente OAuth do Google e o app da Meta passam a ter **uma** origem e **um** endereço de retorno cada (hoje, um por
  instituição): menos manutenção da Operadora.
- Privacidade: o registro central guarda e-mails (dado pessoal, `sigilo: pessoal`). A Administração da rede **não** ganha
  tela para listá-los (só contagens); leitura e escrita só pelo sistema, com auditoria de colunas (nunca valores).
- A existência de um e-mail em uma instituição não é revelada: a tela de entrada responde igual para "sem acesso" e
  "e-mail desconhecido".
- Risco: se o registro ficar fora de sincronia com os usuários da instituição, a pessoa não vê a instituição na escolha.
  Mitigação: a gravação no registro acontece na mesma ação que concede o acesso, e a conferência final é sempre na
  instituição. Rotina de reconciliação fica no roadmap.
- Sessões antigas (sem instituição) deixam de valer: todos entram de novo uma vez (a sessão dura 8 horas).
