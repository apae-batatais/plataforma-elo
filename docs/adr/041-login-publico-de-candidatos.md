# ADR-041 · Login público de candidatos (Talentos)

Situação: proposta (aguarda aprovação da Diretoria) · Data: 1 de dezembro de 2026 · Proposta: #296
Complementa: ADR-012 (várias instituições no mesmo Elo, com isolamento por instituição)

## Contexto

Até hoje, toda entrada no Elo exige conta Google da instituição: `conferirLoginGoogle()`
(`src/nucleo/sessao/google.ts`) recusa qualquer e-mail fora do domínio institucional
(`payload.hd === dominio`). O módulo Talentos (#296) precisa que **candidatos de fora da
instituição** — sem conta institucional e sem vínculo nenhum com o Cadastro Único — preencham o
próprio currículo e acompanhem candidaturas. É a primeira vez que o Elo abre uma porta pública,
com login próprio (e-mail e senha), e isso é dado de quem não é funcionário: precisa de um
tratamento de segurança e de retenção diferente do que já existe.

## Decisão

1. **Novo tipo de sessão.** `Sessao` (`src/nucleo/sessao/token.ts`) ganha o campo `tipo:
   'colaborador' | 'candidato'`. Sessão sem o campo continua valendo como `'colaborador'`
   (compatibilidade com sessões já emitidas pelo login Google). Sessão de candidato é emitida por um
   fluxo novo (e-mail e senha, confirmação por e-mail — detalhado em
   `src/modulos/talentos/especificacao.md`), nunca pelo login Google.
2. **Isolamento por instituição herdado, sem exceção nova.** Sessão de candidato sempre carrega
   `instituicao` — não existe, para candidato, a exceção "sessão antiga sem instituição" que o
   `sessaoValeNa()` mantém para colaboradores de antes da Rede (ADR-012). O currículo e as
   candidaturas de uma pessoa ficam só nos dados da instituição em que ela se cadastrou; candidatar-
   se numa segunda instituição que também use o Elo exige outra conta, com outro currículo.
3. **Candidato não é um papel do Cadastro Único nem passa pelo `Autorizador`.** Não tem perfil nem
   escopo: é dono só do próprio registro, identificado pelo `candidato_id` da própria sessão. Os
   casos de uso do Talentos para candidato nunca aceitam um id vindo do cliente para decidir "de
   quem" é o currículo ou a candidatura — só o da sessão.
4. **Senha com hash, sem biblioteca nova.** `scrypt` do módulo `node:crypto` (mesma função já usada
   para dado sensível em `src/nucleo/credenciais/cifra.ts`), com sal por registro. Token de
   confirmação de e-mail e de redefinição de senha seguem o padrão já usado em
   `novoCodigoDeMidia`/`resumo` (`src/modulos/comunicacao/aplicacao/publicacoes.ts`): valor aleatório
   enviado ao candidato, só o hash fica guardado.
5. **Retenção e única exceção a "nada é apagado".** Currículo e respostas de candidato não contratado
   ficam até 24 meses sem atividade; vencido o prazo, uma rotina anonimiza o registro (nome, contato
   e documentos saem; fica só o que vira estatística) e **apaga de verdade** o arquivo de currículo
   enviado no Drive — único caso no Elo em que um arquivo é apagado, por ser dado de quem não é
   funcionário e por um currículo anonimizado não ter mais razão de existir como arquivo.
6. **Dado próprio do módulo, no banco.** Dado de candidato fica no schema `talentos` do banco da
   instituição, separado do Núcleo e dos funcionários (regra 5 do `CLAUDE.md`), com as mesmas colunas
   de controle, sigilo e auditoria de qualquer outra tabela do Elo. *(Atualização de 03/12/2026: o
   texto original dizia "planilha `talentos`"; a Diretoria decidiu em 02/12 que o Talentos nasce no
   banco Postgres, ADR-042. O desenho das tabelas está na seção "Banco de dados" da especificação, #320.)*

## Consequências

- O Elo passa a servir páginas sem exigir login institucional — a superfície pública cresce e precisa
  de atenção a ataques comuns de formulário público (preenchimento automático, tentativa de adivinhar
  senha); fica para a construção da T1 (frente `infraestrutura`) decidir limites de tentativa e
  eventual verificação anti-robô, sem inventar isso nesta ADR.
- Um e-mail vazado de `Candidatos` nunca concede acesso a nenhuma conta institucional: são sistemas
  de login completamente separados.
- A exceção de apagar o arquivo de currículo precisa estar clara no manual e na Ajuda, para não
  parecer contradição com "nada é apagado" nas demais telas do Elo.
- Sessão de candidato e de colaborador usam o mesmo mecanismo de assinatura (JWT, `jose`), então uma
  rotina que valida sessão sem checar o `tipo` esperado poderia tratar um candidato como colaborador
  (ou vice-versa) por engano — todo caso de uso novo do Talentos deve checar o `tipo` explicitamente,
  e isso entra nos testes de acesso da T1.
