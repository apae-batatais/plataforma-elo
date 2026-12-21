# Especificação — Instituição sem Google Workspace (proposta #427)

Decisão de arquitetura: **ADR-053**. Complementa `docs/especificacao-rede.md` e
`docs/especificacao-rede-endereco-unico.md` (ADR-052). App: Rede (Núcleo da Rede mexido por pedido desta proposta).

## Objetivo e para quem
Uma instituição **sem Google Workspace** (sem domínio próprio, sem Drive compartilhado) ser cadastrada na Rede e usar o
Elo. Para quem: a Administração da rede (cadastra) e as instituições pequenas que aderem.

## Decisões da Diretoria (comentários da #427, 21/12/2026)
1. **Arquivos:** opção 1.3 — sem arquivos para essas instituições por enquanto. Os apps funcionam sem anexos.
2. **E-mail:** opção 2.1 — só avisos dentro do Elo; a tela de cadastro diz isso com clareza. Remetente do Elo fica
   no roadmap.

## Usuários e permissões
Não muda: só a Administração da rede cadastra e edita instituições; ninguém da rede vê pessoas.

## Entidades
Sem coluna nova nem migração. `rede.instituicoes.pasta` e `remetente_email` já são opcionais no esquema
(`src/nucleo/rede/tabelas.ts`); a obrigatoriedade está só em `salvarInstituicao`.

## Regras de negócio (cada uma com teste)
1. `salvarInstituicao` **não exige** a pasta: cadastro sem pasta, sem domínio e sem e-mail de envio salva
   (instituição de teste fictícia: código, nome e um administrador inicial com e-mail de qualquer domínio).
2. Se a pasta for informada, as regras atuais continuam (link válido; pasta não repetida em outra instituição).
3. Instituição com pasta de anexos já criada (`planilhas.anexos`) **não pode ficar sem pasta**: o cadastro
   recusa com "Esta instituição já tem anexos guardados. Para não perdê-los, mantenha a pasta."
4. `garantirPastaDeAnexos` (Aplicar atualização) em instituição sem pasta **não falha**: devolve "sem pasta, nada a
   criar" e o resto da configuração (abas/perfis) segue.
5. `conferirInstituicao` sem pasta devolve situação "sem pasta" (não é erro) com a mensagem: "Sem pasta no Drive:
   a instituição funciona sem fotos, vídeos, currículos e anexos."
6. Sem pasta, `obterAplicacao` entrega `arquivos = null` (já é assim) e **toda tela de apps que envia arquivo
   some com o campo de arquivo** em vez de mostrar erro depois: Requisições (foto/vídeo), Comunicação (anexos),
   Conhecimento (anexos), Talentos (upload de currículo e imagens da divulgação em Administração > Divulgação).
   O Desenvolvedor confere cada tela: onde hoje o campo aparece e só falha ao enviar, passa a ficar oculto com a
   dica "Anexos não estão ativos nesta instituição."
7. Sem e-mail de envio, avisos ficam só dentro do Elo (comportamento atual, ADR-027); nenhum erro, nenhum
   aviso perdido. Teste: evento que geraria e-mail em instituição sem remetente cria só o aviso interno.
8. Auditoria de cadastro como hoje (colunas alteradas, nunca valores).

## Telas
**Cadastro da instituição** (`src/app/(rede)/rede/formulario-instituicao.tsx`, usuário: Administração da rede).
- Caminho mais curto: 3 campos obrigatórios (código, nome, um administrador inicial) e "Salvar" — sem rolar até a pasta.
- Seção "Pasta no Drive da instituição" passa a se chamar **"Arquivos (opcional)"**; o campo "Link da pasta" deixa
  de ser obrigatório. Texto: "Só para instituições com Google Workspace. Sem pasta, o Elo funciona normalmente, mas
  sem fotos, vídeos, currículos enviados e anexos. Dá para informar a pasta depois."
- Seção do e-mail de envio ganha texto: "Sem e-mail de envio, os avisos aparecem só dentro do Elo. Instituições sem
  Google Workspace ficam assim." Campo continua opcional, dica "nao-responda@dominio-da-instituição".
- Estados: gravando/gravou/erro como hoje; erro mantém o que foi digitado. Erro da regra 3 aparece junto ao campo da pasta.
- Ação sem volta: nenhuma nova.
- Componentes: os atuais (`Campo`, `Botao`, etc.); nada novo em `src/ui/`. Celular e teclado: ordem atual preservada.
- Quadro de conferência da instituição: linha da pasta mostra "Sem pasta (opcional)" em vez de erro.

**Apps (Requisições, Comunicação, Conhecimento, Talentos):** regra 6; sem tela nova.

**Lista de instituições da Rede** (`src/app/(rede)/rede/page.tsx`): etiqueta pequena **ao lado do nome** da
instituição: "Sem arquivos" quando não há pasta e "Avisos só no Elo" quando não há e-mail de envio. Sem coluna nova
(a tabela está no limite de largura em 1366px, #422/#426). Decisão da Diretoria na conferência, 21/12/2026.

## Documentos a atualizar
`docs/guia-adesao-instituicao.md` (pasta e e-mail passam a ser opcionais, com o que se perde), `docs/termo-adesao.md`
(frase de que sem pasta não há guarda de arquivos), manual/Ajuda dos assuntos citados, `docs/especificacao-rede.md`
(remover "obrigatório" da pasta), `docs/adr/018` (nota apontando a ADR-053).

## Fica de fora
Armazenamento de arquivos para quem não tem Workspace (Drive da Operadora ou serviço de objetos); remetente de e-mail
do Elo ou de terceiros; migrar arquivos entre pastas.

## Frentes
- `regras e dados`: regras 1–5 e 7 com testes (inclui quem pode cadastrar).
- `telas`: formulário do cadastro, quadro de conferência, etiquetas na lista da Rede e ocultar campos de arquivo (regra 6).
- `infraestrutura`: nenhuma.

## Entregas
Uma só (pequena, conferível na prévia): regras, telas e documentos acima.

## Critérios de pronto (conferência na prévia)
1. Em Rede, cadastrar instituição fictícia só com código, nome e administrador inicial: salva.
2. Entrar nela e abrir Requisições, Comunicação, Conhecimento e Talentos: nenhum campo de arquivo aparece e nada dá erro.
3. O cadastro explica, nas seções de arquivos e de e-mail, o que a instituição perde.
4. Na lista da Rede, a instituição fictícia mostra as etiquetas "Sem arquivos" e "Avisos só no Elo" ao lado do nome,
   sem a tabela passar da largura da tela em 1366px.
5. Informar uma pasta depois e usar "Aplicar atualização" liga os anexos; tentar tirar a pasta de quem já tem anexos é recusado.

## Decisões da Diretoria na conferência (21/12/2026)
1. Incluir nesta entrega a etiqueta ao lado do nome na lista da Rede (seção Telas).
2. Confirmado: bloquear a retirada da pasta quando já há anexos (regra 3).
3. Confirmado: esconder os campos de arquivo e mostrar a dica (regra 6).
4. Confirmado: uma entrega só.

## Decisões tomadas sozinho (e o custo se estiverem erradas)
1. Bloquear a retirada da pasta quando já há anexos (regra 3). Se errada: Administração da rede teria de conseguir
   desligar; é um ajuste pequeno na regra.
2. Ocultar campos de arquivo em vez de mostrá-los desativados (regra 6). Se errada: troca de texto nas telas.
3. Uma entrega só. Se errada: dividir regras e telas em duas sub-issues.
