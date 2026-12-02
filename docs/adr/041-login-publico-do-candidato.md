# ADR-041 · Login público do candidato (conta própria, fora do Google da instituição)

- Situação: proposta, aprovada com a especificação da issue #296
- Data: 02/12/2026
- Complementa: ADR-011 (camada de aplicação), ADR-012 (isolamento por instituição) e ADR-027 (e-mail)

## Contexto
Até aqui toda pessoa que entra no Elo tem conta Google do domínio da instituição e e-mail ativo na aba
`Usuarios`. O app Talentos precisa de uma entrada para quem **não é funcionário**: o candidato cria o
currículo, responde ao questionário e acompanha candidaturas. É a primeira área pública do Elo, com dado
pessoal de gente que não tem vínculo com a instituição (LGPD). A Diretoria decidiu (issue #296): conta
própria com e-mail e senha, sem celular (SMS/WhatsApp ficam no roadmap); prazo de guarda de 24 meses
desde a última atividade e anonimização depois do prazo.

## Decisão
1. **Identidade separada.** O candidato **não é** `Usuario` do Núcleo: não tem perfil, atribuição nem
   permissão. Existe só na planilha `talentos_candidatos` (aba `Candidatos`). Nenhuma tela do Elo
   aceita a sessão do candidato e nenhuma rota do candidato aceita a sessão Google.
2. **Sessão própria.** Cookie `HttpOnly`, `Secure`, `SameSite=Lax`, JWT com destinatário (`aud`)
   `candidato` e a instituição descoberta pelo endereço (ADR-012). A chave de assinatura é **derivada**
   do segredo de sessão que já existe (HMAC com um rótulo fixo), sem Secret novo. Dura 8 horas, como a
   sessão institucional. A sessão guarda só o id do candidato; tudo o mais é lido a cada requisição.
3. **Senha.** Mínimo de 10 caracteres, sem regra de composição. Guardada com `scrypt` do próprio Node
   (sem dependência nova), sal por candidato; nunca registrada em log nem na auditoria.
4. **Confirmação de e-mail e redefinição de senha** por link de uso único, validade de 24 horas (conta)
   e 1 hora (senha); só o hash do código fica na planilha. O envio usa a peça de e-mail da ADR-027. Sem
   remetente cadastrado na instituição, **não se cria conta** (a tela explica); não há conta sem e-mail
   confirmado.
5. **Defesas simples, sem serviço pago:** mensagem igual para "e-mail não existe" e "senha errada"; 5
   senhas erradas bloqueiam o login por 15 minutos (contador na planilha); no máximo 1 e-mail de
   confirmação ou de redefinição por endereço a cada 5 minutos; campo isca no formulário de criar
   conta. CAPTCHA fica fora (exige serviço externo).
6. **Mínimo de dados.** Não se pede CPF, data de nascimento, foto, raça, deficiência, religião nem
   qualquer dado sensível do art. 5º, II, da LGPD. O campo livre avisa para não escrever isso. O arquivo
   de currículo enviado (entrega 4) é lido e **descartado**, nunca guardado.
7. **Retenção e anonimização.** Dado do candidato é guardado por 24 meses desde a última atividade
   (entrar, editar o currículo, candidatar-se, responder ao questionário). Uma tarefa agendada
   (`talentos.retencao`, como a `conhecimento.avisos`) avisa por e-mail 30 dias antes e, vencido o prazo,
   **anonimiza**: troca nome, e-mail, telefone, cidade, texto livre, descrições e hash de senha por
   valores neutros e remove a possibilidade de entrar; mantém só números para estatística (vaga, etapa
   final, faixa de aderência, nível de formação, contagens). O candidato pode pedir a anonimização na
   hora ("Encerrar minha conta") com a senha. Não é exclusão: a linha e o `id` continuam, o que respeita
   a regra 6 do projeto ("nada é apagado"); o que muda é o conteúdo pessoal.
8. **Auditoria.** Alteração feita pelo candidato nos próprios dados registra `registrarAuditoria` com o
   candidato como autor e as colunas alteradas. Quando a equipe abre o currículo de um candidato, grava
   `acao: 'leitura'`. O candidato só alcança linhas com o próprio `candidato_id`, conferido em todo caso
   de uso (teste: candidato A nunca lê nem altera dado do candidato B).
9. **Dados em planilhas separadas:** `talentos` (cargos, questionário, modelos de etapas e vagas, sem dado
   de pessoa) e `talentos_candidatos` (tudo do candidato), ambas criadas pelo "Preparar estrutura"
   (ADR-018). Nenhuma delas é a planilha de funcionários.

## Consequências
- Primeira rota pública do Elo: grupo de rotas próprio, com layout sem o menu da equipe. O restante do
  Elo continua exigindo login Google.
- A anonimização troca o conteúdo da linha, mas o **histórico de versões do Google** guarda os valores
  antigos. Mitigação: o drive da instituição é restrito (ADR-018); o guia de implantação diz que o
  histórico da planilha `talentos_candidatos` deve ser limpo ou expirar pela política do drive. Se a
  Diretoria exigir eliminação total, é nova decisão (exceção à regra 6, com ADR).
- Quem esquecer o e-mail de cadastro só recupera a conta pelo e-mail; sem celular, não há outro canal.
- O e-mail de confirmação depende de a instituição ter o remetente configurado (ADR-027).
- Custo se estiver errado: separar a identidade depois de misturada seria uma migração; por isso a
  separação nasce já na entrega 1.
