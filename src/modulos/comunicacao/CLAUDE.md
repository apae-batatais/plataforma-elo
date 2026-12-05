# Módulo Comunicação — regras para o agente

Leia antes `especificacao.md` desta pasta e o `CLAUDE.md` da raiz.

- Escopo: altere apenas `src/modulos/comunicacao/` e as rotas `src/app/(elo)/comunicacao/`.
- Armazenamento: tabelas declaradas em `dados/tabelas.ts` (schema `comunicacao` do banco, migração `src/nucleo/banco/migracoes/0007_comunicacao.sql`; ADR-042). Mudança de coluna = migração nova, nunca editar a aplicada; "Preparar estrutura" não vale mais para este app. Não leia nem grave
  abas de outros módulos; se precisar de dado de outro módulo, siga a ADR-013.
- Pastas: `dominio/` regras puras; `aplicacao/` casos de uso (sempre com `Autorizador`,
  histórico e `registrarAuditoria`); `dados/`; `telas/`; `testes/`.
- Dados pessoais: `Pedidos.solicitante`, `solicitante_nome` e `imagem_confirmada_por`;
  `Historico.usuario`; `Contatos.nome` e `email`; `Anexos.nome`; `Envios.destinatarios`. Sensível: `Anexos.arquivo_id`
  (a foto pode mostrar pessoas: leitura só pelo Elo, com auditoria).
- Nada é apagado: pedido cancelado, recusado ou juntado fica com a situação; o histórico só
  recebe inclusões; calendário e contatos são encerrados com `ativo = FALSE`.
- Datas do dia sempre no horário de Brasília (`diaEmBrasilia`), nunca `toISOString().slice(0, 10)` direto.
- Permissões: `comunicacao.<recurso>.<acao>`, declaradas no manifesto.
- Instagram automático (ADR-043): desligado por padrão pela variável `ELO_INSTAGRAM_AUTOMATICO` (só `1` liga), lida só por `instagramAutomaticoLigado` em `src/plataforma/instagram.ts`. Desligado, telas, ações e as três tarefas da rotina o ignoram; o código e as abas ficam.
- Instagram (ADR-028): `aplicacao/instagram.ts` usa a peça `src/nucleo/credenciais/`. O token nunca sai da camada de
  aplicação (tela, rota, log, erro e auditoria não o mostram); só `comunicacao.configurar` conecta e desconecta.
- Publicação automática (ADR-028, entregas 2 e 3): `aplicacao/publicacoes.ts` (agendar, rotina, mídia temporária) e a aba
  `Publicacoes`. Post (1 foto JPG), carrossel (2 a 10 fotos) e Reel (1 vídeo MP4/MOV) saem do `tipoDePublicacao` em
  `dominio/publicacao.ts`; no carrossel, `container_id` guarda a lista dos contêineres das fotos (com vírgula) até o do
  carrossel existir. Cada item da mídia vai à Meta pelo mesmo código, com `?n=`. A rotina grava como `sistema`; o código da mídia temporária só existe na planilha como resumo; a rota
  `/api/midia-temporaria/<código>` é pública e sempre responde "não encontrado" sem pista. Só a Comunicação e a
  coordenação (`comunicacao.revisar`) veem e mexem na publicação.
- Envios por e-mail (ADR-027): `aplicacao/envios.ts`. Release e artigo agendados com "Enviar pelo Elo" criam um `Envio`
  pendente; a tarefa `comunicacao.envios` da rotina (em `src/plataforma/rotina.ts`) envia, com 3 tentativas. O corpo da
  mensagem nunca é gravado e o erro gravado é resumido (sem endereço nem texto). Só `comunicacao.revisar` vê e tenta de novo.
- Avisos por e-mail (ADR-027, entrega 3): `aplicacao/avisos.ts` e textos fixos em `dominio/aviso.ts` (só número do pedido, o que fazer e o
  link; nunca título nem descrição). Devolvido, aguardando aprovação e publicado criam um `Envio` (tipo `aviso`, coluna `modelo`) na mesma ação
  que muda o pedido, só com `avisos_por_email` ligado (aba `Parametros`) e `emailDisponivel`; falha na criação nunca desfaz a mudança. Resumo de
  revisão, lembrete das 8h e aviso de falha de envio nascem na tarefa `comunicacao.avisos` (`src/plataforma/avisos-comunicacao.ts`). Falha de
  aviso nunca altera a situação do pedido. Só `comunicacao.configurar` liga e desliga.
- Resultado das postagens (Fase 4, #65): `aplicacao/resultados.ts` e colunas `alcance`, `curtidas`, `comentarios`, `salvamentos`,
  `metricas_em` e `metricas_aviso` em `Publicacoes`. A tarefa `comunicacao.metricas_instagram` (em `src/plataforma/publicacoes.ts`)
  só age às 3h de Brasília e busca publicadas há até 90 dias, pelo mesmo token da publicação. Só a rotina grava; a tela lê
  (`comunicacao.revisar` no pedido, `comunicacao.indicadores` no painel). Número que a Meta não devolve nunca apaga o anterior.
- Campo Projeto no pedido (L20, evento de captação, #281): colunas opcionais `projeto_id` e `projeto_codigo` em `Pedidos`. A lista de projetos (`ProjetoParaPedido`) chega pela plataforma (`projetosParaPedido` em `src/plataforma/ligacoes.ts`) nas `opcoes.projetos` de `enviarPedido` e `reenviarPedido`; o servidor confere de novo (a lista da tela não vale como prova) e o projeto já gravado continua valendo ao reenviar. `pedidosDoProjeto` é a visão de ligação para o Projetos: só número, título, tipo, situação e se está pendente, nunca quem pediu; exige `comunicacao.acessar`. Nunca importe o app Projetos.
