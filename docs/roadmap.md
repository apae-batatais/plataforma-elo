# Roadmap · Elo

Atualizado em 7 de novembro de 2026 · Diretoria (dona do produto)

Registra o que ficou combinado para depois em cada app do Elo. Cada fase ganha a sua própria
especificação antes de ser construída.

A ordem de trabalho entre os apps fica no [backlog](backlog.md).

## Orçamento

Especificação de Execução, Tesouraria e Histórico aprovada em 07/11/2026
(`src/modulos/orcamento/especificacao-execucao-tesouraria.md`). Ordem: 1D.1 → 1E → 1C.1 → 1C.2 → 1D.2.

### Histórico (1E) · pontas que ficaram para depois (09/11/2026)

- [ ] **Painel geral da 1B** usar o Histórico para mostrar todos os anos (hoje mostra até 4 exercícios).
- [ ] **Histórico vindo do realizado** (regra 25): a partir do primeiro ano com a Execução no app, o histórico
      desse ano vem do realizado, e não da importação. Depende da 1C.1.
- [ ] Confirmar com a Diretoria a associação das linhas antigas às fontes (pendência 4 da especificação):
      hoje a pessoa escolhe a fonte de cada linha na importação.

### Entrega 1C · realizado informado à mão (especificado em 10/11/2026, issue #59)

A primeira versão não importa o WK Radar: o realizado é digitado por mês, serviço, grupo, fonte e natureza
(`src/modulos/orcamento/especificacao-execucao-tesouraria.md`, seção "Revisão de 10/11/2026").
Ordem: 1C.1 → 1C.2 → 1D.2.

- [ ] **Importar o realizado a partir de um modelo**, ou criar uma ferramenta que mapeia as colunas da
      planilha de origem com base na estrutura do Elo (decisão da Diretoria em 09/11/2026). As linhas entram
      na mesma aba `Realizado`. Depende de a Diretoria definir o modelo ou de uma amostra da exportação do
      WK Radar (com dados fictícios ou anonimizados).
- [ ] Casar o realizado da contabilidade pelo código da conta contábil dos grupos e fontes (o campo vem da
      proposta #127, 14/11/2026); código nas Contas da Tesouraria e nos Serviços; somar painéis por código.
- [ ] Realizado por lançamento (fornecedor, documento, fila "A classificar", regras de classificação), se a
      Diretoria quiser o detalhe.
- [ ] Conferência dos termos e do recurso livre (regras 16 e 17 da especificação): entram com a 1D.2, porque
      comparam os saldos com o realizado.

### Entrega 1C.2 · painel de execução e recursos livres, pontas para depois (17/11/2026, issue #185)

Especificado em `src/modulos/orcamento/especificacao-execucao-tesouraria.md`, seção "Entrega 1C.2".

- [ ] Perguntas P1 a P6 sobre o WK Radar (correspondências, nível do grupo, folha por área, "a classificar",
      o que conta como realizado, diferença de cerca de R$ 166 mil): respondê-las junto com a importação.
- [ ] Aba `Adiantamentos` própria, com baixa escolhida a cada ressarcimento, se a baixa automática não servir.
- [ ] Exportar a tabela de execução em CSV; clicar no serviço para ver o detalhe filtrado.

### Folha em caixa, passivo e provisão · para depois (14/11/2026, issue #126)

Especificado em `src/modulos/orcamento/especificacao-folha-caixa-passivo.md`.

- [ ] Importar a provisão e o saldo da reserva junto com o realizado, quando a importação existir (hoje são digitados).
- [ ] Rescisão antecipada de contrato por prazo determinado, reflexos do aviso e encargos patronais sobre a rescisão.
- [ ] Férias fracionadas em até três períodos no caixa.
- [ ] Verba rescisória por fonte conferida com o plano de aplicação do termo (depende de Parcerias).

### Profissionais cedidos · para depois (14/11/2026, issue #125)

Especificado em `src/modulos/orcamento/especificacao-cedidos.md`.

- [ ] Cedido no realizado e na execução (lançamento automático mensal), se a Diretoria quiser.
- [ ] Custo equivalente calculado pelo app (hoje digitado), depois de haver referência salarial.
- [ ] Aviso de fim de cessão também por e-mail; duplicar cedido; cadastro em lote de cedidos.
- [ ] Cobertura por serviço com o cedido atribuído a quem cede (painel de sustentabilidade, issue #131).
- [ ] Confirmar com a contabilidade da instituição como a cessão é reconhecida (gratuidade recebida).

### Rateio e fontes · pontas que ficaram para depois (10/11/2026, issue #91)

- [ ] Rateio R1: item de despesa sem serviço ("Comum"), botão "Dividir igualmente" e prévia com os custos reais lançados.
- [ ] Prestação de contas por termo (no app Parcerias): prazos de prestação parcial (antes de cada
      parcela), anual e final; regras do financiador que suspendem o pagamento (ex.: aluno sem
      frequência acima de 30 dias); gestores e fiscais da parceria (decisão de 11/11/2026, issue #95).
- [ ] Renovar termo copiando o do ano anterior em Parcerias (sugestão, issue #95).
- [ ] Ligar a receita do termo à fonte do termo no Orçamento.
- [ ] Conferência dos termos da Tesouraria usando as fontes de Parcerias.
- [ ] Anexar o arquivo do termo em Parcerias.

## Painel de sustentabilidade financeira · para depois (14/11/2026, issue #131)

Especificado em `src/modulos/orcamento/especificacao-sustentabilidade.md`.

- [ ] Aporte medido sobre o **realizado**, mês a mês: depende de Parcerias registrar o repasse **recebido**.
- [ ] Repasse em atraso calculado pelas datas das parcelas (hoje só pelos adiantamentos da Tesouraria, 1C.2).
- [ ] Painel por coordenação e aporte na Ficha do serviço (plataforma).
- [ ] Custo por serviço nos anos fechados (a importação do histórico, 1E, não traz).
- [ ] Sugestões: baixar o painel, simulador de repasse, número no menu quando passa do limite, texto pronto de negociação.

## Comunicação

App para gerenciar os pedidos de publicação: calendário de temas, pedidos de qualquer
funcionário, revisão, aprovação, agendamento e publicação. Cada OSC tem as próprias demandas,
contatos e contas conectadas.

### Fase 1 · especificação aprovada (06/11/2026), em construção

Fluxo completo sem nenhuma integração externa (especificação:
`src/modulos/comunicacao/especificacao.md` no repositório):

- Calendário (data exata ou período, tipos de peça sugeridos), pedidos (com "fora do
  calendário", data desejada, urgência pela antecedência mínima e aviso de autorização de
  imagem), revisão, aprovação, agendamento e publicação marcada à mão com o link.
- Instagram agendado pela Comunicação no Meta Business Suite.
- Release e artigo: o app abre um e-mail pronto no Gmail (destinatários em cópia oculta, assunto
  e texto); a Comunicação anexa o arquivo.
- Avisos só no Elo (pendências na tela inicial e número no menu).
- Indicadores de volume, prazo e cobertura do calendário, para a coordenação e a Diretoria.

### Fase 2 · ligação com o Gmail

- [ ] Ligação do Elo com o Gmail (peça nova do núcleo e configuração no Google da instituição).
- [ ] Avisos por e-mail quando a pessoa precisa agir e quando o pedido é publicado.
- [ ] Lembrete por e-mail à Comunicação no dia agendado.
- [ ] Rotina agendada no servidor envia release e artigo na data e hora marcadas, pelo Gmail da
      Comunicação, com o anexo.
- [ ] Envio registrado; em caso de falha, a Comunicação é avisada e o pedido não passa para
      "Publicado".
- [ ] Verificação do app no Google para OSCs de outros domínios usarem o envio.
- [x] Aproveitar a mesma ligação para o aviso por e-mail do app Requisições: especificado em
      `src/modulos/requisicoes/especificacao.md` (#61, entrega 7).

Especificada em 15/11/2026 (#63, ADR-027): envio pelo Elo por conta de serviço com delegação no domínio,
remetente "não-responda@" cadastrado na instituição, rotina a cada 15 minutos. Ficam para depois:
verificação do aplicativo pelo Google (só se alguma instituição não usar delegação no domínio) e botão
"Enviar e-mail de teste" (sugestão).

### Fase 3 · publicação automática no Instagram

- [ ] Conexão da conta profissional da OSC (ligada a uma página do Facebook).
- [ ] Liberação temporária da foto ou do vídeo só durante a publicação (a Meta exige endereço
      público).
- [ ] Publicação na hora marcada e gravação do link do post.
- [ ] Em caso de falha, aviso à Comunicação e volta para "Agendado".
- [ ] Confirmar antes se a Meta exige revisão do app.

Especificada em 15/11/2026 (#64, ADR-028): conexão da conta de cada OSC pelo Elo (credenciais cifradas),
post com imagem, Reel e carrossel, rotina compartilhada com a #63. A Meta exige revisão do app e
verificação da empresa para outras OSCs usarem (pendência da Diretoria). Entregue em 20/11/2026 (entrega 3 de 3: Reel e carrossel). Ficam para depois: capa própria do Reel, história
(story), comentários e mensagens, publicar no Facebook, escolher "primeiro comentário" e conta
pessoal (a Meta só aceita conta profissional).

> **Pausada em 03/12/2026 (#309, ADR-043):** a Diretoria decidiu não seguir a verificação da empresa na Meta (#166).
> O código fica, desligado pela chave `ELO_INSTAGRAM_AUTOMATICO`, e as telas só oferecem o caminho à mão.
> **Instagram: retomar a publicação automática quando houver verificação da empresa na Meta (#166).**

### Fase 4 · resultado das postagens

- [x] Alcance e curtidas das postagens do Instagram nos indicadores: especificado em
      `src/modulos/comunicacao/especificacao.md` (#65), com comentários e salvamentos também, buscados
      sozinhos uma vez por dia pela conexão já feita na Fase 3. Fica de fora a Capacidade de Indicadores
      da plataforma (#57).

### Melhorias deixadas para depois

- [x] Considerar feriados no cálculo de dias úteis da antecedência mínima: feito na entrega #67
      (a lista de feriados agora é do Núcleo e vale para a Comunicação e a Requisições).

## Plataforma (arquitetura)

### Depois de cerca de 5 clientes · banco relacional (ADR-017, 07/11/2026)

- [x] Migrar o armazenamento das Google Planilhas para Postgres relacional, app por app (ADR-042, #303, entregas 1 a 11).
- [x] Hospedagem e banco na região de São Paulo (Neon, `aws-sa-east-1`).
- [x] Decidir entre banco compartilhado e banco por cliente: um projeto por instituição (ADR-042).
- [x] Copiar os dados reais das planilhas para o banco: dispensado pela Diretoria (o Elo ainda não estava em uso, 02/12/2026).
- [x] Compartilhamento das Google Planilhas com a conta de serviço removido pela Diretoria (08/12/2026); os arquivos continuam existindo, só sem acesso do Elo.
- [ ] Entrega 12 do banco: retirar do código a memória, o híbrido e o vocabulário de planilha (ver `docs/especificacao-banco-de-dados.md`).
- [ ] Decidir onde ficam fotos e vídeos (hoje no Drive, ADR-014).

## Projetos

App novo (issue #107; especificação em `src/modulos/projetos/especificacao.md`), em 7 entregas (P1 a P7).
Ficou para depois (12/11/2026):

- [ ] Avisos por e-mail quando a pessoa precisa agir (depende da ligação com o Gmail, Comunicação fase 2).
- [ ] Anexos (edital, contratos) e assinatura eletrônica.
- [ ] Gantt interativo e caminho crítico.
- [ ] Exportar o marco lógico e o Termo de Abertura em PDF.
- [ ] Modelos de projeto por tipo e cópia de projeto.
- [ ] Conferir a licença do Guia Project DPro (Creative Commons não comercial) se o Elo vier a ser cobrado.

## Ligações entre apps, onda 2 (issue #116, especificado em 14/11/2026)

Especificação: `src/modulos/projetos/especificacao.md`, seção "Ligações, onda 2" (ADR-023).

- [ ] **Prazos de prestação de contas do termo** no projeto: dependem de Parcerias ter esses prazos (ver "Rateio e
      fontes"). Por ora o projeto mostra fim da vigência e datas das parcelas.
- [ ] Outras contagens e resultados da Avaliação como indicador: entradas e saídas no período, quebra por faixa
      etária ou sexo, % que melhorou e % com suspeita de violação de direitos (a Diretoria aprovou só vínculos
      ativos, índice médio e reavaliação em dia, em 13/11/2026).
- [ ] Mudar o mínimo de 5 pessoas por tela ou por OSC (hoje é fixo e vale para todas).
- [ ] Atualizar o rascunho do termo quando o projeto muda (hoje só avisa a diferença de valor).
- [ ] "Repetir evento da edição anterior" (sugestão): copia série, orçamento de custos e fonte.
- [ ] Número no menu de Parcerias com os rascunhos de termo para completar (sugestão).
- [ ] **Completar, concluir e encerrar o rascunho do termo em Parcerias** (Parcerias, regras 23 e 26): a entrega L2
      (#241) cria e lista o rascunho, mas o Financeiro ainda não tem a ficha de rascunho com "Concluir termo" e
      "Encerrar rascunho"; até lá, o termo definitivo é cadastrado por "Novo termo".
- [ ] Sugerir o projeto no Realizado do Orçamento quando o grupo de gasto é de evento (sugestão).
- [ ] Trocar o projeto de um pedido na tela de revisão da Comunicação (hoje só quem pediu escolhe, ao enviar ou reenviar).
- [ ] Comparação da série com todas as edições, mesmo as que a pessoa não vê, só com os totais (hoje só entram as edições que ela vê).

## Ligações entre apps

Issue #115 (onda 1), especificação em `docs/especificacao-ligacoes-entre-apps.md` e ADR-022. Ondas 2 e 3: issues #116 e #117.
Ficou para depois (14/11/2026):

- [ ] Valor na requisição pedido a quem pede e desconto automático das compras aprovadas no saldo (precisa de cotação e preço).
- [ ] Bloqueio de aprovação por falta de saldo ou de fonte (hoje só aviso).
- [ ] Remanejamento e suplementação das linhas de projeto dentro do Orçamento.
- [ ] Cancelar sozinho os pedidos de publicação quando o projeto for cancelado.
- [ ] Bloco de termos de Parcerias na Ficha do serviço (onda 2).
- [ ] Realizado por atividade vindo do Orçamento (hoje, por projeto; por atividade só pelas compras ligadas).
- [ ] Sugestões de experiência na Ficha do serviço: faixa "o que pede ação", atalhos de nova requisição e nova ideia, comparação com o ano anterior e impressão.

## Agenda única e busca única (issue #117, especificação em `docs/especificacao-agenda-e-busca.md`)

Ficou para depois (14/11/2026):

- [ ] Segunda entrega, depois das ondas 1 e 2 (#115 e #116): bloco "Ligado a isto" em projeto, termo e serviço;
      serviços como resultado da busca (precisam da Ficha do serviço); feriados na agenda (#67).
- [ ] Datas do Orçamento, prazos de prestação de contas (Parcerias) e prazo das portas de Projetos na agenda,
      quando existirem.
- [ ] Avisos por e-mail dos prazos (ligação com o Gmail, #63) e assinatura da agenda no Google Agenda.
- [ ] Busca em Avaliação (dado sensível; só com pedido da Diretoria).
- [ ] Sugestões ao digitar e filtro por app nos resultados da busca.

## Painel de indicadores (issue #57, especificação em `docs/especificacao-indicadores.md`)

Ficou para depois (15/11/2026):

- [ ] Indicadores novos que cruzam apps.
- [ ] Avaliação, Parcerias e Projetos no painel (hoje não têm indicador pronto).
- [ ] A Ficha do serviço passar a usar a mesma função de cálculo dos módulos.
- [ ] Foto mensal guardada, painel em PDF, alerta de indicador fora da referência e indicadores por serviço.
- [ ] Painel para coordenações ou Leitura (hoje só a Diretoria).

## Motor de avaliação (issue #62, especificação em `src/modulos/avaliacao/especificacao.md`, ADR-026)

Ficou para depois (15/11/2026):

- [ ] Instrumentos reais com escala (aguardam nome e perguntas da Diretoria, sem dados reais).
- [ ] Converter o questionário diagnóstico atual em instrumento do motor.
- [ ] Editor de instrumentos pela tela.
- [ ] Módulos de Educação e Saúde/CER usando o motor.

## Educação: avaliação de evolução (issue #163, especificação em `src/modulos/educacao/especificacao.md`, ADR-029)

Ficou para depois (15/11/2026):

- [ ] Cadastro de turmas no Núcleo e escopo do educador por turma (hoje, turma = serviço).
- [ ] Texto de cada nível de nota (0 a 3) por item, se a equipe tiver (hoje, legenda geral).
- [ ] Revisão do instrumento: item 6 da Educação Infantil mistura turma, turno e acessibilidade; uniformizar "progresso" e "avanço" (nova versão).
- [ ] Opção "não se aplica" nos itens.
- [ ] Indicadores de Educação como números do serviço em Projetos e Parcerias (ligações entre apps).
- [ ] Sugestões: lembrete de reavaliação, copiar profissional e função da última aplicação, mostrar a nota do período anterior no item.

## Saúde/CER: avaliação de evolução (issue #68, especificação em `src/modulos/saude/especificacao.md`, ADR-030)

Ficou para depois (15/11/2026):

- [ ] Texto de cada nível de nota (0 a 3) por item e opção "não se aplica", se a equipe tiver.
- [ ] Prontuário, evolução clínica e agendamento de sessões do CER (fora do escopo da avaliação).
- [ ] Escopo por equipe dentro do serviço (hoje, o escopo é o serviço).
- [ ] Indicadores de Saúde como números do serviço em Projetos e Parcerias (ligações entre apps).
- [ ] Peça comum de avaliação entre Educação e Saúde, se a repetição de código pesar.
- [ ] Sugestões: lembrete de reavaliação, copiar profissional e função da última aplicação, mostrar a nota do período anterior no item.

## Núcleo: feriados (issue #67, especificação em `docs/especificacao-feriados.md`, ADR-034)

Especificada em 17/11/2026. Ficou para depois:

- [ ] Feriados na agenda única (segunda entrega da agenda, #117).
- [ ] Feriados por unidade ou cidade (hoje a lista é única para a instituição).
- [ ] Recalcular a urgência de pedidos já enviados na Comunicação quando um feriado for incluído.
- [ ] Sugestões: mostrar no pedido da Comunicação o feriado que entrou na conta; incluir vários anos de uma vez.

## Auditoria na leitura de anexos (issue #66, especificação em `docs/especificacao-leitura-de-anexos.md`, ADR-033)

Ficou para depois (17/11/2026):

- [ ] Janela de auditoria (uma linha por pessoa e anexo a cada N minutos) se vídeos encherem a aba de auditoria.
- [ ] Conferir se o arquivo já pertence a anexo de outro módulo na mesma pasta.

## Núcleo: cadastro de pessoa e vínculo com serviço (issue #198, especificação em `docs/especificacao-pessoas-e-vinculos.md`, ADR-035)

Especificada em 18/11/2026. Ficou para depois:

- [ ] Vínculos familiares e responsáveis legais na mesma janela.
- [ ] Importar pessoas coladas de uma planilha (como em Acessos e Serviços).
- [ ] Unir cadastros duplicados e corrigir vínculo lançado por engano pela tela.
- [ ] Pedir à Diretoria, dentro do Elo, a ligação de pessoa fora do escopo.
- [ ] Publicar os eventos `PessoaVinculadaAServico` e `PessoaDesligadaDeServico` em fila quando houver consumidor.
- [ ] Sugestões: "Cadastrar outra pessoa no mesmo serviço"; link "Cadastrar pessoa" nas telas de avaliação sem pessoas.


## Ajuda e manual em PDF (issue #232, especificação em `docs/especificacao-plataforma.md`, ADR-040)
- Busca por palavra dentro da Ajuda e "Imprimir só este assunto": sugestões, aguardam decisão da Diretoria.
- PDF gerado de verdade (biblioteca) com numeração de página: só se houver necessidade de arquivo
  sem navegador.

## Orçamento: plano de contas estruturado (issue #221, especificação em `src/modulos/orcamento/especificacao.md`, ADR-036)

Três entregas (1 de 3 a 3 de 3).

- [ ] Responder P3 (folha por serviço ou área), P5 (o que conta como realizado) e P6 (diferença entre OFICIAL e
      POR ÁREA) da #185 com a contabilidade.
- [ ] Agrupar e somar painéis pelo plano de contas (Área, Grupo e Item), se a Diretoria quiser (outra proposta).
- [ ] Importar o plano de contas de uma planilha (por ora é cadastro manual).
- [ ] Plano de contas, entrega 1 (#221): "Cadastrar em lote" de Áreas e de Itens contábeis e busca por nome ou código na tela do Plano (previstos na especificação; não entraram na entrega 1).
- [ ] Plano de contas, entrega 2 (#221): colunas opcionais "Item contábil" e "Área do plano" na importação de despesas por planilha (prevista na especificação; não entrou na entrega 2). O CSV de despesas já traz as colunas.
- [ ] Item contábil e Área do plano no realizado importado, quando a importação do realizado existir.

## Avaliações: menu em família e formulários uniformes (issue #223, especificação em `docs/especificacao-plataforma.md`, ADR-037)

Especificada em 21/11/2026. Ficou para depois:

- [ ] Componente único de formulário de avaliação entre os três apps (hoje só o mesmo leiaute).
- [ ] Página própria da família "Avaliações" e painel comum aos três eixos.
- [ ] Busca por nome também no formulário da Saúde (sugestão).

## Requisições: agendamento de veículos (issue #229, especificação em `src/modulos/requisicoes/especificacao.md`)

Especificada em 21/11/2026. Ficou para depois:

- [ ] Campo de passageiros conferido com a capacidade do veículo.
- [ ] Aviso por e-mail ao Transporte (junto com o aviso por e-mail das requisições).
- [ ] Relatório de quilometragem e de usos com problema por veículo e mês.
- [ ] Condutor ligado ao cadastro de pessoas; abastecimento, multas e vistoria com foto.

## Requisições: agendamento de espaços (issue #230, especificação em `src/modulos/requisicoes/especificacao.md`)

Especificada em 21/11/2026. Ficou para depois:

- [ ] Repetição semanal (toda terça às 14h); reserva de mais de um dia.
- [ ] Itens de apoio, taxa de uso, aprovador por espaço e formulário público.
- [ ] Cancelar reserva já aprovada; marcar "não usado"; agenda por dia com filtro de espaço.

## Base de Conhecimento (especificado em 21/11/2026, issue #231)

Especificação: `src/modulos/conhecimento/especificacao.md` (ADR-039). Ordem: publicação e ciência → teste
de compreensão → curtir e comentar → aviso por e-mail.

- [ ] Geolocalização na ciência (sem travar quem negar a permissão do navegador).
- [ ] Carimbo de tempo ICP-Brasil (depende de a Diretoria contratar um prestador credenciado).
- [ ] Prazo de ciência por publicação e lembrete por e-mail para quem segue pendente (o aviso inicial ao publicar já existe).
- [ ] Vídeo, mais de um anexo e link externo como formato de publicação.
- [ ] Exportar a lista de ciências; relatório por pessoa entre publicações.
- [ ] Editar o próprio comentário, respostas a comentários e aviso ao editor de novos comentários.
- [ ] Embaralhar a ordem das opções do teste a cada tentativa.

## Plataforma: migração para banco Postgres (issue #303, especificação em `docs/especificacao-banco-de-dados.md`, ADR-042)

Planejada em 02/12/2026. Nada construído antes de a Diretoria aprovar o plano. Ordem das entregas na
especificação (0 a 11). Ficou para depois:

- [ ] Mostrar tamanho do banco e horas de processamento do mês na tela da instituição.
- [ ] Segurança por linha (RLS) do Postgres como segunda trava, se a Diretoria quiser.
- [ ] Função da Netlify na região de São Paulo (só no plano pago), para reduzir a latência.

## Talentos (currículos, banco de talentos e fit cultural; especificado em 01/12/2026, issue #296)

Especificação: `src/modulos/talentos/especificacao.md` (ADR-041). Ordem: T1 conta do candidato,
currículo e banco de talentos → T2 cargos, fit cultural e aderência → T3 vagas, modelos de etapas e
páginas do candidato → T4 agente de IA.

- [ ] Login do candidato por celular, com confirmação por SMS ou WhatsApp (exige contratar um
      serviço pago de envio — fica de fora enquanto só e-mail/senha atender).
- [ ] Aviso automático ao candidato por e-mail a cada mudança de etapa da candidatura.
- [ ] Entrevista por vídeo, agenda de entrevistas e assinatura de proposta dentro do Elo.
- [ ] Painel do candidato com dicas do que falta no currículo antes de se candidatar.
- [ ] Ligar candidato aprovado e contratado a uma `Pessoa` do Cadastro Único automaticamente (hoje é
      um processo manual, fora do Talentos).

## Talentos: banco de dados (#320, especificado em 03/12/2026)

Seção "Banco de dados" em `src/modulos/talentos/especificacao.md`. A T1 só começa depois da entrega 4 da
migração (#303), que traz as migrações por módulo.

- [ ] Recalcular a aderência de candidaturas antigas quando o RH mudar o nível esperado do cargo
      (hoje a aderência fica guardada como era na época).
- [ ] Mostrar ao candidato a própria aderência ou as respostas enviadas (hoje ele não vê).

## Plataforma: limpeza interna do armazenamento (#343, especificado em 08/12/2026, ADR-045)

Sem prazo, em partes (testes do Núcleo, da plataforma, dos módulos; retirada da memória; nomes). Fica para
depois, só se a Diretoria quiser: trocar o contrato de "aba e número de linha" por "tabela e id".

## Rede: assinatura, planos e pagamento (#357, especificado em 11/12/2026, ADR-048)

Especificação: seção "Assinatura, planos e controle de pagamento" em `docs/especificacao-rede.md`.

- [ ] Gateway de pagamento (Pix, boleto, cartão) e baixa automática; hoje a Administração da rede marca "pago".
- [ ] Preços de plano e de complemento dentro do Elo (hoje a Diretoria confirma por fora).
- [ ] Autoatendimento: a instituição escolher ou trocar o plano sozinha.
- [ ] Aviso 7 dias antes do vencimento e relatório de receita prevista (sugestões, a Diretoria decide).
- [ ] Limites por plano (usuários, armazenamento) e cobrança proporcional na troca de plano.

## Núcleo: cadastro de pessoas em lote (#350, especificado em 10/12/2026, ADR-047)

Depende da #349 (UF e CEP). Ficou para depois, se a Diretoria quiser: planilha de exemplo para baixar,
baixar as linhas com problema, escolher um serviço para vincular todo mundo no fim, atualizar quem já
existe, desfazer uma importação em lote, mais de 500 pessoas por arquivo, e unificar o motor de leitura
do Orçamento com o do Núcleo.

## Núcleo: UF e CEP no endereço da pessoa (issue #349, especificação em `docs/especificacao-pessoas-e-vinculos.md`)

Especificada em 10/12/2026. Ficou para depois:

- [ ] Buscar cidade, bairro e UF a partir do CEP (depende de contratar um serviço externo; decisão de 09/12/2026).
- [ ] Logradouro, número e complemento do endereço.
- [ ] Decidir se `cidade` também passa a ter sigilo `pessoal`.

## Núcleo: mais de um papel por pessoa (issue #348, especificação em `docs/especificacao-pessoas-e-vinculos.md`)

Especificada em 10/12/2026. Ficou para depois:

- [ ] Corrigir início ou fim de um papel já gravado, pela tela.
- [ ] Motivo ao encerrar papel (exige coluna nova em `Papeis`).
- [ ] Etiquetas de todos os papéis ao lado do nome na lista de Pessoas (sugestão).

## Talentos: divulgação pública (#380, especificado em 16/12/2026, ADR-051)

Especificação em `src/modulos/talentos/especificacao.md`, seção "Divulgação pública do Talentos".
Ficou para depois (sugestões, a Diretoria decide):

- [ ] Escolher manualmente quais vagas ficam em destaque (hoje: as 3 mais recentes).
- [ ] Contar visitas à divulgação para medir a taxa exata de cadastro (exige decisão de privacidade e ADR).
- [ ] Pré-visualização da página antes de salvar (o botão de compartilhar entrou na entrega; Diretoria, 18/12/2026).
- [ ] Reaproveitar o conteúdo num perfil público da instituição no Núcleo, se surgir outra necessidade.

## Plataforma: navegação da Administração (#382, especificado em 16/12/2026)

- [x] Link "Ver serviços desta área" / "Ver acessos" e ícones distintos no menu: entraram na entrega
      (Diretoria, 18/12/2026).
- [ ] Menu "Administração" recolhível como um todo, se passar de 12 itens.

## Manual: área da Rede e e-mail de envio (issue #383, especificação em `docs/especificacao-rede.md`)

Especificada em 16/12/2026. Ficou para depois (decisão de 15/12/2026, a Diretoria não registrou agora):

- [ ] Mensagem "O Elo está sendo atualizado" dizer que só **Atualizar banco** resolve.
- [ ] A publicação atualizar o banco das instituições sozinha.
- [ ] Mensagem de cadastro indisponível ao candidato (falta de e-mail de envio) sem falar de problema interno.
- [ ] A tela **Conferir** avisar quando falta o e-mail de envio.
- [ ] Testar o envio com grupo no Google e registrar o resultado.

## Núcleo: perfis de acesso editáveis (issue #375, especificação em `docs/especificacao-perfis-de-acesso.md`, ADR-049)

Especificada em 15/12/2026. Ficou para depois:

- [ ] Editar pela tela as permissões dos módulos (Orçamento, Avaliação, Talentos etc.).
- [ ] Tela de cadastro de Unidades (as permissões de escrever e excluir já existem).
- [ ] Desativar pessoa (hoje "excluir" em Pessoas só encerra papel).
- [ ] Duplicar perfil e mostrar o que cada pessoa pode fazer na linha de Acessos (sugestões).

## Plataforma: atualização de dependências e alertas do Dependabot (#374, especificado em 15/12/2026)

Especificação: `docs/especificacao-atualizacao-de-dependencias.md`.

- [ ] Regra permanente: prazo máximo para corrigir alerta grave e atualização agrupada do Dependabot (a Diretoria limitou a #374 ao plano).
- [ ] Next.js 16 e troca do `exceljs`: só se algum alerta futuro exigir.

## Orçamento: vigência da folha ao mudar o início (#385, especificado em 16/12/2026)

Ficou para depois:

- [ ] Editar ou corrigir uma linha de vigência antiga pela tela.
- [ ] Avisar também meses soltos sem valores vigentes (hoje só o ano inteiro).

## Orçamento: resultado por plano de contas, Previsto × Realizado (#396, especificado em 16/12/2026)

Cumpre o item "Agrupar e somar painéis pelo plano de contas" da seção da #221. Ficou para depois:

- [ ] Receita por Área e por Grupo/Item no painel (exige coluna `area` no Realizado de receita; hoje a receita só aparece em Total geral, por Fonte).
- [x] Previsto da folha dentro do Painel de execução e do painel novo (hoje o RH aparece com realizado e "sem previsto"); proposta #403 (entregue em 18/12/2026).
- [ ] Baixar planilha (CSV) do painel; segunda visão pela Área do plano; modelos de filtro salvos; destaque de execução acima de 100%.

## Parcerias: cadastro de fonte, cronograma em tabela e plano com contrapartida (#407, especificado em 18/12/2026)

Especificação em `src/modulos/parcerias/especificacao.md` (regras 29 a 35). Ficou para depois:

- [ ] Aporte com o mesmo cronograma em tabela (hoje, modo e parcelas em campos soltos).
- [ ] Editar cronograma e plano de uma fonte já cadastrada (hoje só se adiciona fonte nova).
- [ ] Conferência "contrapartida do termo × soma das contrapartidas das fontes".
- [ ] Converter a contrapartida antiga das fontes para as categorias do plano (hoje o Financeiro distribui à mão).

## Plataforma: formatação de valores monetários (#410, especificado em 18/12/2026)

Especificação: `docs/especificacao-formatacao-de-valores-monetarios.md`. Ficou para depois:

- [ ] Padronizar também números que não são dinheiro (percentuais, contagens, tamanho de arquivo), hoje
  repetidos em vários arquivos com casas decimais diferentes.
- [ ] Rever o modo curto de `formatarValor` ("R$ 1,2 mi") se algum gráfico precisar de mais precisão.

## Orçamento: folha prevista nos painéis de execução (#403, especificado em 17/12/2026)

Ficou para depois:

- [ ] Previsão do ano mostrar a folha no Grupo escolhido, em vez de numa linha à parte.
- [ ] Pessoal cedido no previsto dos painéis de execução.
- [ ] Um Grupo e Item da folha por Serviço (hoje um só para toda a folha).
- [ ] Carregar a escolha do ano anterior já na abertura do exercício (#384); alerta quando o salário é lançado em Grupo diferente do escolhido.

## Rede: endereço único de acesso e registro central (#424, especificado em 19/12/2026)

Especificação: `docs/especificacao-rede-endereco-unico.md` (ADR-052). Ficou para depois:

- [ ] Rotina que reconcilia o registro central de acessos com os usuários de cada instituição.
- [ ] Tela da Administração da rede para cadastrar acessos de uma instituição (hoje só a Administração da plataforma dela).
- [ ] Troca de instituição para candidatos do Talentos.
- [ ] Remover de vez a coluna `enderecos` do cadastro das instituições (hoje fica sem uso).
- [ ] Instituição sem Google Workspace: pasta de arquivos (hoje obrigatória no Drive compartilhado) e e-mail de envio (hoje do domínio da instituição). Proposta #427, decidida na conferência de 19/12/2026.

## Instituição sem Google Workspace (proposta #427)

Especificação: `docs/especificacao-rede-sem-workspace.md` (ADR-053). Ficou para depois, por decisão da Diretoria (21/12/2026):

- [ ] Arquivos (fotos, vídeos, currículos) para instituição sem Workspace: pasta no Drive da Operadora ou armazenamento próprio do Elo.
- [ ] Remetente de e-mail do Elo (domínio da Operadora ou serviço de terceiros) para instituição sem Workspace.

## Talentos: página pública mais empolgante (#438, especificado em 21/12/2026)

Especificação: `src/modulos/talentos/especificacao.md`, seção "Página pública do Talentos mais empolgante". Ficou para depois:

- [ ] Números de impacto puxados automaticamente de outros apps (exige mudança de arquitetura: um app não lê outro).
- [ ] Foto no depoimento (depende de consentimento de imagem).
- [ ] Histórico e reordenação de cada depoimento.

## Talentos como app no menu (proposta #436, ADR-054)

Especificação: `src/modulos/talentos/especificacao.md`, seção "Talentos como app no menu e porta do candidato em `/talentos-vagas`". Ficou para depois:

- [ ] Redirecionar o endereço antigo `/talentos` do candidato para `/talentos-vagas`, se a divulgação for compartilhada antes da entrega.

## Requisições: "Desativar" no lugar de "Excluir" (proposta #444)

Especificação: `src/modulos/requisicoes/especificacao.md`, seção "Tipos de requisição: "Desativar" no lugar de "Excluir"". Ficou para depois:

- [ ] Trocar "Excluir" por "Desativar" (texto e ícone de interruptor) em Veículos, Espaços, Itens aceitos e nas demais telas com o mesmo liga-desliga reversível, se a Diretoria quiser padronizar.

## Tela principal com indicadores gerenciais (proposta #446, especificado em 24/12/2026)

Especificação: `docs/especificacao-tela-principal.md` (ADR-055). Ficou para depois:

- [ ] Reservas de espaço e de veículo na agenda da semana.
- [ ] Escolher o período do tempo de atendimento e da execução orçamentária na tela principal.
- [ ] Tempo de atendimento por Tipo ou por setor na tela principal (já existe no Painel de prazos).
- [ ] Agenda da equipe ou da área para coordenação e Comunicação (hoje a agenda da semana é só da pessoa).
- [ ] Marcar atividade como concluída direto da tela principal (sugestão).
