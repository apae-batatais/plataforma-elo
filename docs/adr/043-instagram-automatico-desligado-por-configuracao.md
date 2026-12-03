# ADR-043 · Instagram automático desligado por uma chave de configuração

- Situação: proposta (especificação da issue #309)
- Data: 03/12/2026

## Contexto
A publicação automática no Instagram (ADR-028) depende de verificação da empresa e revisão do app na Meta
(pendência #166). Em 03/12/2026 a Diretoria decidiu não seguir isso agora. As telas oferecem um caminho que não
funciona, e a rotina tenta renovar credenciais e publicar à toa. A Diretoria também pediu para **não retirar o código**.

## Decisão
1. Uma variável de ambiente, `ELO_INSTAGRAM_AUTOMATICO`, liga o recurso; só o valor `1` liga. Padrão: desligado.
2. Uma única função, `instagramAutomaticoLigado`, em `src/plataforma/instagram.ts`, lê a variável. Telas, ações e rotina
   consultam essa função.
3. Desligado: as telas escondem o recurso, as ações o recusam e as três tarefas da rotina (publicar, renovar
   credencial, buscar resultado) devolvem `{ desligado: 1 }` sem chamar a Meta nem gravar.
4. Nada é apagado: abas, colunas, ADR-028 e testes continuam. Os testes da Fase 3 e 4 rodam com a chave ligada.

## Consequências
- Religar = criar a variável na Netlify e publicar (gasta um crédito, ADR-019); nenhuma reconstrução.
- A chave vale para toda a plataforma, não por instituição.
- Mais um ponto de configuração para a Operadora conhecer; documentado na especificação da Comunicação.
- Publicações já agendadas como automáticas ficam paradas até alguém marcar como publicado à mão.
