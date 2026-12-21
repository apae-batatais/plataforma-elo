# ADR-053 · Instituição sem Google Workspace: pasta de arquivos opcional e avisos só dentro do Elo

- Situação: proposta (aguarda aprovação da Diretoria no PR de especificação da #427)
- Data: 2026-12-21
- Complementa: ADR-014 (anexos no Drive), ADR-018 (pasta por instituição), ADR-027 (e-mail de envio) e ADR-052 (endereço único)

## Contexto

Com o endereço único (ADR-052), uma instituição sem domínio próprio consegue entrar no Elo. Mas o cadastro
ainda exigia o link de uma pasta num Drive compartilhado (ADR-018) e o e-mail de envio precisava ser do
domínio da instituição (ADR-027). Instituição pequena, sem Google Workspace, não conseguia aderir.
Hoje o banco Postgres (ADR-042) guarda todos os dados; a pasta serve só para fotos, vídeos e currículos.

## Decisão (Diretoria, 21/12/2026, na proposta #427)

- **Arquivos:** a instituição sem Workspace **não tem arquivos por enquanto** (opção 1.3). A pasta no Drive
  passa a ser **opcional** no cadastro. Sem pasta, os apps funcionam sem anexos, como a ADR-014 já prevê
  ("fotos e vídeos ainda não estão ativos nesta instituição"). Nenhuma peça nova no Núcleo.
- **E-mail:** a instituição sem Workspace **só recebe avisos dentro do Elo** (opção 2.1). O e-mail de envio
  continua opcional e do domínio da instituição; nenhum remetente da Operadora ou de terceiros.
- Quando a instituição passar a ter Workspace, a Administração da rede informa a pasta e o e-mail de envio no
  cadastro e usa "Aplicar atualização": a pasta de anexos é criada e os recursos aparecem. Nada se perde,
  porque nada foi gravado em arquivo antes.
- Voltar a **tirar** a pasta de uma instituição que já tinha anexos **não** é permitido pelo cadastro
  (os arquivos existentes ficariam inacessíveis): o Elo bloqueia com mensagem.

## Consequências

- Alteração de regra do Núcleo (`salvarInstituicao` e `conferirInstituicao`) e das telas do cadastro,
  por pedido explícito desta proposta.
- Sem pasta, Talentos não aceita upload de currículo (o candidato preenche o formulário) nem imagens da
  divulgação; Requisições e Comunicação não aceitam foto, vídeo ou documento; Conhecimento não aceita anexo.
  É a perda aceita pela Diretoria; custo se a decisão mudar: construir armazenamento próprio (nova ADR).
- O termo de adesão e o guia de adesão passam a dizer que a pasta e o e-mail de envio são opcionais e o que
  a instituição perde sem eles.
- Fica no roadmap: arquivos para quem não tem Workspace (Drive da Operadora ou armazenamento do Elo) e
  remetente de e-mail do Elo.
