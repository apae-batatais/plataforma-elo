# Especificação da Plataforma — v1 (resumo para o repositório)

Documento completo, com diagramas: https://claude.ai/artifact/FuL5TfpJoxSZJA7NBo6t34
Este arquivo é o resumo que acompanha o código. Em caso de conflito, as ADRs
em `docs/adr/` valem sobre este resumo. A ADR-011 mudou a arquitetura:
camada de aplicação na Netlify; o armazenamento passou das planilhas para o banco Postgres (ADR-042).

## Objetivo
Reunir em um só lugar os apps de cada departamento da Apae Batatais, sobre um
Núcleo comum de pessoas, acesso e auditoria. Primeiros apps: Orçamento (Fase 1)
e Avaliação de Serviços Sociais da Assistência Social (Fase 2).

## Princípios
1. Simples antes de elegante: uma linguagem, um banco, um app, um deploy.
2. Nenhum servidor para administrar.
3. Um dado, um dono: cada pessoa é cadastrada uma única vez.
4. Apps independentes.
5. LGPD por padrão: proteção no banco, não só na tela.
6. Tudo escrito no repositório.
7. Entregas pequenas e reversíveis, revisadas em prévia.

## Camadas
| Camada | Pasta | Conteúdo |
| --- | --- | --- |
| Portal | `src/app` | Login, menu por perfil, layout |
| Módulos | `src/modulos/<id>` | Um app por departamento |
| Capacidades | `src/capacidades` | Motor de avaliação, Indicadores |
| Núcleo | `src/nucleo` + planilhas `nucleo` e `auditoria` | Armazenamento, acesso, pessoas, organização, auditoria, sessão |

## Núcleo (planilha `nucleo`, uma aba por tabela)
Abas: Unidades, Areas, Servicos, Pessoas, Papeis, VinculosFamiliares,
VinculosServico, Usuarios, Perfis, PerfilPermissoes, Atribuicoes.
Planilha `auditoria`, aba Registros (somente inclusão).
Definições em `src/nucleo/estrutura/tabelas.ts`.

## Perfis iniciais
| Perfil | Vê | Altera |
| --- | --- | --- |
| Administrador da plataforma | Configuração, usuários, auditoria | Organização e acessos; não vê atendidos |
| Diretoria | Todas as pessoas, auditoria, indicadores | Aprovações |
| Financeiro | Orçamento | Previsão e lançamentos |
| Coordenação de serviço | Atendidos do seu escopo e familiares | Cadastro e vínculos do escopo |
| Técnico avaliador | Atendidos do seu escopo | Avaliações que conduz |
| Leitura | Painéis agregados | Nada |

Escopo de atribuição: global, unidade, área ou serviço. Escopo de unidade ou
área cobre os serviços daquela unidade ou área.

## Eventos do Núcleo
| Evento | Quando |
| --- | --- |
| `PessoaVinculadaAServico` | Novo vínculo ativo com serviço |
| `PessoaDesligadaDeServico` | Vínculo encerrado (com motivo) |

## Roteiro
| Fase | Entrega | Para avançar |
| --- | --- | --- |
| 0 · Fundação | Camada de aplicação, armazenamento em planilhas, acesso, auditoria, demonstração, CI | Google Cloud, Drive e Netlify configurados; login Google institucional |
| 1 · Orçamento | Importação 2026/2027, previsão, folha e rateio, lançamentos, painel | Execução confere com a planilha; DPO definido |
| 2 · Avaliação | Motor + módulo da Assistência, primeiro ciclo da UR | Ciclo fechado, enquadramentos justificados |

Fase 2, entrega 1 (06/11/2026): módulo Avaliação de Serviços Sociais, com avaliação inicial e anual, comparativo da mesma pessoa, painel por serviço atual e fundamento legal do instrumento (ADR-016). O motor de avaliação fica para as próximas entregas.
| 3 · Expansão | Educação, Saúde/CER, novos módulos | — |

## Situação da Fase 0
- [x] Camada de aplicação (Next.js) com módulos e regras de fronteira
- [x] Armazenamento em Google Planilhas pela conta de serviço, com controle de versão (ADR-011)
- [x] Acesso por perfil e escopo e auditoria na camada de aplicação
- [x] Login Google institucional (conferido no servidor) e demonstração com dados fictícios
- [x] Publicação na Netlify pelo GitHub (oficial manual, prévia por PR)
- [x] Google Cloud: conta de serviço e ID do cliente OAuth
- [x] Planilhas Núcleo e Auditoria criadas e compartilhadas com a conta de serviço
- [ ] Capacidade de Indicadores (cálculo e painel): especificação em `docs/especificacao-indicadores.md` (#57)
- [ ] Cadastro de pessoa e vínculo com serviço: especificação em `docs/especificacao-pessoas-e-vinculos.md` (#198)

## Textos e demonstração sem nomes próprios (proposta #97)

**Objetivo**: o Elo atende várias OSCs; nenhum texto visto por quem usa, nem dado fictício, cita
instituição, unidade, marca ou cidade reais. **Para quem**: todas as pessoas que usam o Elo, a
Operadora da rede e quem confere as prévias. **Frentes**: telas (textos) e regras e dados (dados
fictícios e configuração inicial do Núcleo, a pedido da proposta). Fora os textos e dados
fictícios listados abaixo, nenhum módulo muda.

### Regra permanente (decisão da Diretoria, 11/11/2026)
Textos de tela, dicas, exemplos, mensagens, dados fictícios e manual **nunca citam nome próprio**
de instituição, unidade, marca ou cidade. Termos genéricos: "instituição", "nome da instituição",
"OSC", "Sede". Fica de fora a documentação interna (especificações, ADRs, metodologia, regras do
agente), que quem usa o Elo não vê. A regra já está no `CLAUDE.md` (neste PR). O Desenvolvedor
repete a regra nas habilidades `telas` e `regras-e-dados` na entrega.

### O que muda
1. **Nomes da demonstração** (`src/nucleo/config.ts`): instituição `exemplo` passa a
   "Instituição Exemplo A" (por extenso: "Instituição Exemplo A (fictícia)"); `modelo` passa a
   "Instituição Exemplo B" ("Instituição Exemplo B (fictícia)"). Códigos, domínios e unidades não
   mudam. "Instituição Operadora da Plataforma" continua como a Administração da rede, sem perfis
   dos apps. A tabela da seção "Demonstração" de `docs/especificacao-rede.md` já foi atualizada
   neste PR; atualizar `tests/nucleo/instituicoes.test.ts`.
2. **Textos da Rede**: cadastro da instituição (`formulario-instituicao.tsx`: dicas, placeholder e
   exemplo de unidades) e as 4 mensagens de erro de `src/nucleo/rede/rede.ts` usam exemplos
   genéricos: "Instituição Exemplo", `instituicao-exemplo`, `instituicao.org.br`,
   `elo.instituicao.org.br`, `sede=Sede`. Descrição da página: "As instituições que usam o Elo".
   Passo a passo do endereço de acesso: endereço genérico.
3. **Outros textos**: Orçamento (dica do Total CEBAS: "o que a instituição efetivamente
   desembolsa"); Tesouraria › Contas ("As contas da instituição onde o dinheiro fica guardado…");
   Requisições (dica "Onde é o serviço": "Ex.: Sede, banheiro do pátio"); exemplo do cadastro de
   serviços em lote (`cadastro-em-lote.tsx`), que cita a área "Rural" e a unidade "Filial"
   (trocar por área e unidade iniciais, como "Educação" e "Sede").
4. **Dados fictícios**: requisição com local "Sede, banheiro do pátio"; departamento "Apae Rural"
   → "Produção (exemplo)"; receitas "Vendas Vem da Rural (exemplo)" e "Vendas da Rural (exemplo)"
   → "Vendas da produção (exemplo)" e "Venda de mudas (exemplo)" (nomes distintos); pauta
   "Bastidores da horta da Apae Rural" → "Bastidores da horta da instituição"; cidade dos atendidos
   fictícios → "Cidade Exemplo"; unidade fictícia "Unidade Rural (Filial)" → "Unidade Filial
   (exemplo)".
5. **Área "Rural"** (pergunta da Diretoria ao Arquiteto; decisão tomada sozinho, no PR): sai de
   `AREAS_INICIAIS` (`src/nucleo/estrutura/dados-iniciais.ts`); instituição nova nasce com 7 áreas
   e cadastra as suas. Instituições já cadastradas não perdem a área (nada é apagado; "Preparar
   estrutura" só semeia abas vazias). Na demonstração, a área e a unidade fictícias do viveiro
   passam a `producao` ("Produção (exemplo)") e `filial` ("Unidade Filial (exemplo)"), criadas
   pelos dados fictícios, não pela configuração inicial. `rural_viveiro` vira `producao_viveiro`
   e `rural` vira `producao`/`filial` nos dados fictícios e nos testes que os usam.
6. **Manual**: título "Manual do Elo" (Ajuda, `docs/manual/README.md`, documento no Claude Docs);
   a Ajuda e o PDF (`public/manual/manual-elo.pdf`) são atualizados no mesmo PR de entrega.
7. **Comentários internos do código** com exemplos de Apae Franca/Batatais viram genéricos
   (`config.ts`, `rede/tabelas.ts`, `dados-iniciais.ts`, `preparar.ts`, `plataforma/instituicao.ts`).

### Regras de negócio (com teste)
1. A demonstração lista "Instituição Exemplo A" e "Instituição Exemplo B"; uma continua sem ver
   os dados da outra (testes de isolamento existentes seguem verdes).
2. `AREAS_INICIAIS` não contém "Rural"; "Preparar estrutura" numa instituição nova cria 7 áreas.
3. Teste de guarda: nenhum arquivo de `src/` (exceto testes e a lista de e-mails de setor em
   `src/ui/saudacao.ts`), incluindo os dados fictícios, contém "Apae", "Batatais", "Franca" ou
   "Rural" como nome próprio. A palavra "apae" em `saudacao.ts` fica (não é exibida; evita tratar
   e-mail institucional como nome de pessoa).
4. Mensagens de erro do cadastro de instituição continuam validando as mesmas regras, só com
   exemplos genéricos.

### Fica de fora
Dados das instituições reais; especificações, ADRs, metodologia e regras do agente; a lista de
e-mails de setor da saudação.

### Entregas
Uma só (cabe num PR): textos, dados fictícios, nomes da demonstração e manual.

### Critérios de pronto (na prévia)
- A tela de entrada mostra "Instituição Exemplo A" e "Instituição Exemplo B".
- Rede › Nova instituição: dicas, placeholders e erros sem nomes próprios.
- Orçamento, Tesouraria › Contas, Requisições, Comunicação e atendidos fictícios sem nomes
  próprios; o teste de guarda passa.
- Ajuda e manual chamam-se "Manual do Elo".

## Efeitos de acabamento (proposta #109)

**Objetivo**: criar como peças reutilizáveis em `src/ui/` os quatro efeitos de "Efeitos de
acabamento" da identidade visual (`docs/identidade-visual.md`) que hoje não existem, e aplicá-los
em todos os apps de uma vez (decisão da Diretoria, 12/11/2026). **Para quem**: todas as pessoas que
usam o Elo e a Diretoria, que confere nas prévias. **Frentes**: telas. Mexe em `src/ui/`, no
`globals.css` e nas telas dos apps só para trocar elementos existentes pelas peças; nenhuma regra,
aba, permissão ou número muda (a identidade é só a aparência). Sem ADR: não há decisão de
arquitetura, e as peças seguem a regra "sem biblioteca de fora".

### O que já existe (conferido no código)
- Regra global de "menos movimento" (`prefers-reduced-motion` em `globals.css`): reduz a duração
  das animações e transições para 0,01 ms. Ela **não** impede que um contador JavaScript conte; as
  peças novas precisam tratar isso por conta própria (regra 2).
- Entrada da notificação (`entrar-de-cima`, 0,2 s), giro do `BotaoEnviar`, esmaecer de cor na
  troca de tema e de app, e o brilho simples do cartão de app da tela inicial (borda e sombra
  `destaque-suave` ao passar o mouse, em `src/app/(elo)/page.tsx`).
- **Não existem**: números que contam, anel que pulsa, brilho padronizado em todos os cartões
  clicáveis, pisca onde mudou. Também não existem (e ficam fora desta proposta): grade que acende
  em sequência, janela que desliza com fundo desfocado (a `Janela` só escurece o fundo), esmaecer
  ao trocar de aba ou filtro, dicas em ícones e botões. O Arquiteto sugere à Diretoria uma
  próxima proposta com estes.

### As quatro peças (`src/ui/`)
1. **`NumeroQueConta`** (cliente): recebe o valor já formatado pelo servidor mais o número e o
   formato (`moeda`, `pct`, `numero`, de `formatarValor` em `graficos.tsx`). Ao aparecer na tela,
   sobe de 0 até o valor em 0,6 s, com desaceleração; usa algarismos tabulares e largura fixa
   para o texto não "pular". Se o valor for nulo, texto ("—") ou negativo, mostra direto o valor,
   sem contar. Quando o valor muda depois (nova gravação), não recomeça do zero: vai do número
   atual ao novo em 0,3 s.
2. **`AnelPulsante`** (CSS em `globals.css` + classe usada pelo cartão): anel de 2 px na cor de
   alerta (`--negativo`/aviso do tema) com brilho suave que respira em 2,4 s, sem fim enquanto a
   pendência existir. É decoração: o alerta continua com ícone e texto dentro do cartão (regra 4).
3. **`CartaoBrilho`** (classe/peça): ao passar o mouse **ou receber foco pelo teclado**, a borda do
   cartão ganha brilho leve na cor do app (`--destaque`), em 0,2 s. Substitui o brilho avulso do
   cartão da tela inicial e vale para todo cartão que é clicável como um todo.
4. **`PiscaOndeMudou`** (cliente): envolve o trecho da tela que uma gravação pode alterar
   (um número, uma linha de tabela, um cartão) e recebe uma `chave` estável. Depois de uma
   gravação, se o conteúdo desse trecho for diferente do que a pessoa tinha visto, ele recebe um
   fundo `destaque-suave` que some em 0,6 s, uma vez só. Não pisca na primeira abertura da tela,
   nem ao voltar mais tarde sem ter gravado, nem para o que não mudou.

### Regras de negócio (com teste)
1. **Contagem**: `NumeroQueConta` termina sempre exatamente no valor recebido (nunca arredondado
   diferente de `formatarValor`); a conta é uma função pura testável (valor, progresso → texto).
2. **Menos movimento**: com `prefers-reduced-motion: reduce`, o número já aparece no valor final
   (sem contar), o anel não pulsa e fica como anel fixo, o brilho aparece sem transição e o
   "pisca" vira destaque fixo e discreto que some depois de 3 s, sem animação. Nada se perde.
3. **Leitor de tela e impressão**: o texto final do número está no HTML desde o servidor (o
   leitor de tela lê o valor final, não os números intermediários, que ficam `aria-hidden`), e na
   impressão os números saem no valor final. Nenhum efeito retira o foco, atrasa clique ou muda o
   tamanho do elemento.
4. **Alerta nunca só pelo efeito**: o app com pendência vencida tem, além do anel, um
   `Etiqueta` com ícone e texto ("Pendência vencida") no próprio cartão.
5. **Duração**: todo efeito dura entre 0,2 e 0,6 s (exceto o anel, que repete devagar), sem
   dependência de internet e sem biblioteca de fora.
6. **Pisca só depois de gravar e só onde mudou**: a peça guarda o último conteúdo visto de cada
   `chave` por página e só pisca quando a tela chega após uma gravação (a mesma marca `?ok=` que a
   `Notificacao` já usa; a marca precisa ser lida de um modo que não dependa da ordem em que a
   `Notificacao` limpa o endereço). Sem `?ok=`, nunca pisca.
7. **Pendência vencida na tela inicial**: o cartão do app ganha o anel quando a pessoa tem, nesse
   app, pendência com prazo vencido. Conta como vencida: requisição atrasada (além do prazo
   combinado do app) e avaliação atrasada. A tela inicial lê isso pelos mesmos casos de uso que
   os painéis do app já usam, sempre pelo `Autorizador`: quem não vê o app ou o dado não vê o
   anel. Teste de quem vê: perfil sem acesso ao app não recebe o anel; perfil com acesso recebe
   só pelos itens que pode ver.
8. **Sem mudança de dados**: nenhuma peça lê ou grava planilha; as peças só recebem valores já
   calculados e autorizados pela tela.

### Telas (onde se aplica; "todas as telas de todos os apps")
- **Números que contam**: todo número grande (`text-2xl` ou maior em `dd`, `p` ou `span` de
  painel e cartão de topo) de Orçamento (painel, previsão, previsão geral, importações), Requisições
  (painel), Avaliação (início, painel, ficha, formulário), Parcerias, Rede e os valores de
  `Indicadores` em `graficos.tsx`. O Desenvolvedor faz a lista completa com
  `grep -rn "tabular-nums"` e registra no PR o que ficou de fora e por quê (por exemplo, número
  dentro de formulário que muda a cada tecla, como o índice ao vivo do formulário de avaliação:
  ali não conta).
- **Brilho**: cartão de app e atalhos da tela inicial, cartões de topo clicáveis dos apps e
  qualquer cartão que seja um link inteiro. Cartão que não é clicável não ganha brilho (brilho
  promete clique).
- **Anel**: só no cartão de app da tela inicial (as seções de pendência listam o texto, sem
  anel). Cartões de Núcleo (Pessoas, Acessos, Áreas, Serviços) nunca recebem anel.
- **Pisca onde mudou**: depois de salvar, o trecho que mudou: o valor do cartão e do painel afetados,
  a linha da tabela alterada (folha, lotação, itens da previsão, lançamentos, pedidos,
  requisições, avaliações, acessos), o item de lista. O Desenvolvedor passa por todas as ações que
  terminam em `?ok=` (`grep -rn "ok=" src`) e envolve o que cada uma altera; a `chave` é o id do
  registro (nunca nome de pessoa na chave guardada) e o conteúdo comparado é só texto da tela, que
  fica no navegador da própria pessoa (`sessionStorage`, some ao fechar a aba).
- Melhoria apontada: a tela inicial mostra pendências só como lista; com o anel, o app que
  concentra o problema fica visível sem ler a lista.

### Fica de fora
- Grade que acende em sequência, janela que desliza, esmaecer ao trocar aba ou filtro, pontos de
  gráfico que se movem, dicas em ícones e botões (já existem só em parte; próxima proposta).
- Qualquer mudança de regra, permissão, aba ou número; som; biblioteca de animação.
- Efeito em tabela inteira que recarrega (só pisca a linha ou o valor que mudou).

### Frentes
`telas` (peças, aplicação nas telas, `globals.css`). Para a tela inicial, a leitura da pendência
vencida usa casos de uso que já existem (`regras e dados`, só leitura, sem aba nova).

### Entrega
Uma entrega, como a Diretoria pediu, feita em passos com commits separados: (1) peças e testes;
(2) tela inicial (anel e brilho); (3) números nos apps; (4) brilho nos cartões; (5) pisca nas
gravações. No fim, o Desenvolvedor atualiza a tabela "Movimento" da habilidade `telas` (as quatro
peças passam a existir) e a seção de efeitos de `docs/identidade-visual.md`, se algum valor
mudou. Se a entrega ficar grande demais para conferir, o PR diz onde cortar.

### Decisões tomadas sozinho (custo se estiverem erradas)
- **O que é "pendência vencida"**: requisição e avaliação atrasadas, únicas com prazo hoje. Se a
  Diretoria quiser outras (por exemplo, pedido de comunicação urgente), é um ajuste pequeno.
- **Tempos**: contagem 0,6 s, brilho 0,2 s, pisca 0,6 s, anel 2,4 s por ciclo. Ajuste de número.
- **Anel só na tela inicial**; dentro do app o alerta continua como hoje.
- **Não contar números que mudam a cada tecla** (índices ao vivo de formulário).
- **`sessionStorage` para o pisca**: simples e sem servidor; custo: se a pessoa abrir a tela em
  outra aba logo depois de gravar, não pisca. Aceitável.

### Critérios de pronto (na prévia)
1. Em qualquer app, ao abrir o painel, os números grandes sobem de zero e terminam no valor certo.
2. Na tela inicial, passar o mouse (e navegar pelo Tab) em qualquer cartão faz a borda brilhar na
   cor do app.
3. Com um perfil que tenha requisição ou avaliação atrasada, o cartão desse app pulsa e mostra a
   etiqueta "Pendência vencida"; sem atraso, não pulsa.
4. Salvar uma alteração (por exemplo, a lotação de um funcionário) mostra a confirmação em verde
   e faz pulsar de leve só a linha ou o valor que mudou; recarregar a página não pisca de novo.
5. Com "reduzir movimento" ligado no computador, nada anima e todas as informações aparecem.
6. Tema claro e escuro, celular e impressão conferidos; `npm run verificar` e `npm run build` verdes.

## Menu, navegação, leiaute dos painéis e movimento nos gráficos (proposta #118)

Completa a proposta #109 (efeitos de acabamento), que não incluía o movimento dos gráficos. Vale
para todos os apps. A barra do topo com busca é a issue #117 e fica de fora.

### Objetivo e para quem
Quem usa o Elo reconhece de relance em que app, em que grupo e em que tela está, acha o que procura
sem rolar o menu, vê as pendências com a cor do app e percebe nos gráficos o que mudou. Todas as
pessoas, em especial quem usa o Orçamento (menu mais longo).

### O que já existe (conferido no código)
- `src/ui/casca.tsx`: o menu mostra os filhos do app só quando a pessoa está dentro dele; os
  títulos de grupo (`secao`) são um texto pequeno sem recuo próprio; o rodapé tem usuário, "Sair",
  seletor de tema e versão sempre à mostra.
- `src/plataforma/navegacao.ts`: `ICONE_DO_MODULO` mapeia Orçamento, Parcerias e `handshake` para o
  mesmo ícone; `projetos` não está no mapa e cai em "planilhas". A tela inicial
  (`src/app/(elo)/page.tsx`) também usa o ícone do Orçamento para Parcerias e Projetos.
- `src/app/globals.css`: Parcerias reutiliza a cor do Orçamento; Projetos não tem cor.
- Pendências da tela inicial: todas com o ícone âmbar de atenção, sem app de origem.
- `src/ui/graficos.tsx`: nenhum componente anima; o `Linhas` usa `polyline` (não anima por CSS).
- Textos: a tela de entrada diz "em breve, a avaliação diagnóstica"; o título do mês no calendário
  e nos indicadores da Comunicação usa `capitalize` do CSS e vira "Novembro De 2026".
- `TabelaDados` já rola na horizontal, mas sem sinal de que há mais colunas.

### Decisões da Diretoria
- Cores (issue #118, 13/11/2026): **Parcerias em lilás e Projetos em oliva**
  (lilás #7E3F98 claro / #D2A2EA escuro; oliva #5F6B12 claro / #B8C65A escuro). Contraste de texto
  conferido nos dois temas pelo Arquiteto (todos acima de 4,5:1).
- Observação do Product Owner: conferir na prévia, nos dois temas e com simulação de daltonismo, se
  o oliva se confunde com o verde dos alertas (ver "Critérios de pronto").

### Usuários e permissões
Nada muda: o menu continua mostrando só o que a pessoa pode abrir (`menuDoUsuario`). Nenhuma aba,
permissão ou regra de negócio é criada ou alterada.

### Telas

**1. Menu lateral** (`casca.tsx`; computador e celular)

Quem usa e o que quer: chegar a uma tela de um app. Caminho mais curto: app → (grupo, se fechado) →
tela, no máximo 2 cliques e nenhuma rolagem para achar um grupo.

Três níveis, distintos por recuo, peso e espaço (nunca só por cor):
- **App**: ícone na cor do app, nome em peso forte; é o único nível com ícone. Só o app atual vem
  expandido; os outros ficam numa linha.
- **Grupo** (`secao`): cabeçalho recolhível, botão com seta que gira (`aria-expanded`), texto em
  peso médio e recuado em relação ao app, com um pouco mais de espaço acima. Clicar abre ou fecha.
  Apps cujo menu não tem grupos (Parcerias hoje) mostram as telas direto, sem cabeçalho.
- **Tela**: recuada mais um nível, com a linha guia à esquerda; a atual com o traço na cor do app e
  o texto em destaque.

Comportamento dos grupos:
1. Ao entrar numa tela, o grupo dela abre (e só ele, no primeiro acesso); os outros ficam
   recolhidos.
2. Se a pessoa abriu ou fechou um grupo, o menu lembra (`localStorage`, chave própria por app e
   grupo, igual ao já feito com `elo-menu`); sem armazenamento, vale até recarregar.
3. Navegar para uma tela dentro de um grupo recolhido sempre o abre, mesmo que a pessoa o tenha
   fechado antes (a tela atual nunca fica escondida).
4. No menu recolhido (só ícones), os grupos não aparecem; o app abre o primeiro item como hoje.
5. Teclado: a seta é um botão (Enter e espaço abrem e fecham), na ordem natural; o foco fica visível.
6. Com 7 grupos no Orçamento: 7 cabeçalhos mais as telas do grupo aberto (no máximo 6) cabem sem
   rolagem num computador comum.

Nomes de grupo: nenhum grupo repete o nome do app. Em Projetos, o grupo "Projetos" passa a se
chamar **"Ideias e projetos"** (`src/modulos/projetos/manifesto.ts`, alteração autorizada por esta
proposta); o grupo "Diretoria" fica. O Desenvolvedor confere os demais manifestos e lista qualquer
repetição que encontrar, sem renomear sem decisão.

**Rodapé do menu**: uma linha só, com as iniciais, o nome e um botão de menu do usuário. O menu do
usuário (abre por cima, fecha com Esc e ao clicar fora, no teclado e no toque) traz: nome e
perfis, tema (claro, escuro, automático), versão da plataforma e "Sair da plataforma". No menu
recolhido, só as iniciais, que abrem o mesmo menu. Peça nova em `src/ui/` (menu do usuário), o que
mexe no Núcleo; esta proposta pede isso.

**Ícones e cores por app**: cada app tem ícone próprio e cor própria, e o mesmo ícone no menu, no
cartão do início e nas pendências:

| App | Ícone | Cor |
| --- | --- | --- |
| Orçamento | atual (calculadora) | petróleo |
| Requisições, Comunicação, Avaliação | atuais | atuais |
| Parcerias | novo: duas mãos que se encontram (ou dois elos), traço igual aos demais | lilás |
| Projetos | novo: bandeira sobre um caminho com marcos (as portas de decisão) | oliva |

`ICONE_DO_MODULO` e a tela inicial passam a usar um mapa único de ícone por app (hoje há dois
trechos que repetem a escolha). O ícone novo entra em `icones.tsx`; a cor entra em `globals.css`
(três blocos por app: claro, escuro e escuro automático) e na tabela "Cores por app" de
`docs/identidade-visual.md`. Parcerias deixa de compartilhar a regra do Orçamento. Os tons
`--destaque-forte` e `--destaque-suave` seguem o padrão dos outros apps.

**2. Tela inicial** (`src/app/(elo)/page.tsx`)

Primeira dobra: a faixa "Precisa da sua atenção" vem primeiro; a ação principal de cada pendência é
o verbo dela ("Aprovar", "Revisar").
- Cada pendência ganha o campo `app` e mostra o ícone e a cor do app de origem no lugar do ícone
  âmbar; o nome do app vem escrito junto (a cor nunca vai sozinha).
- Pendências do mesmo app vêm juntas, num bloco com cabeçalho (ícone, nome do app e quantidade),
  na ordem dos apps do menu. Pendências da plataforma (atualização de estrutura, pessoas sem
  perfil) vêm num último bloco "Plataforma", com ícone de Administração e cor ardósia.
- Sem pendências: mantém a mensagem atual de confirmação.
- Grade de apps: os cartões da mesma linha têm a mesma altura; os atalhos ficam sempre no pé do
  cartão, de modo que o ícone e o nome alinham entre cartões.
- Celular: os blocos de pendência empilham; a ação continua com 44 px de altura.

**3. Textos**
- Tela de entrada: troca "em breve, a avaliação diagnóstica" por uma frase que não prometa app
  futuro: "Os apps da sua instituição em um só lugar: orçamento, requisições, comunicação,
  avaliação e mais. Cada pessoa vê só o que o seu perfil permite." (sem nome próprio).
- Mês: o título do calendário e o da tela de indicadores da Comunicação deixam de usar
  `capitalize`; só a primeira letra vira maiúscula ("Novembro de 2026"). Mesma regra para qualquer
  texto de data que o Desenvolvedor encontrar.

**4. Painéis longos: atalhos para as seções**

Decisão: **índice de seções com âncoras**, e não abas. Abas escondem o panorama e pioram a
impressão. A peça nova `AtalhosSecoes` (`src/ui/pagina.tsx`) é uma faixa de pílulas ("Neste painel")
no topo, que fica visível ao rolar, leva à seção com rolagem suave (sem animação com "menos
movimento") e marca a seção em foco. Em celular, a faixa rola na horizontal. Cada seção é um
`<section>` com título e `id`. Entra em painéis com 5 ou mais blocos.

Painel geral do Orçamento, hoje 11 blocos, passa a 5 seções (os blocos e seus textos não mudam):

| Seção | Blocos |
| --- | --- |
| Indicadores | Indicadores |
| O ano em foco | Receita e despesa mês a mês; Sobra ou falta em cada mês; Fontes de recurso |
| Comparar exercícios | Despesa mês a mês por exercício; Despesa por área; Despesa por grupo de gasto |
| Receita | Segurança da receita; De onde vem a receita; Liberdade de uso da receita |
| Resumo | Resumo dos exercícios |

O Desenvolvedor confere os outros painéis; os que tiverem 5 ou mais blocos usam a mesma peça e
entram na lista do PR.

**5. Tabelas largas** (`TabelaDados`)
- A tabela nunca corta coluna sem aviso: rola na horizontal dentro do cartão, com a **primeira
  coluna fixa** à esquerda e uma **sombra na borda** do lado em que há mais colunas (some quando a
  pessoa chega ao fim). Quando rola, aparece a dica "Role para o lado para ver mais colunas" (texto,
  não só sombra). O "Resumo dos exercícios" é o caso de conferência.
- Tabelas que já cabem não mudam.

**6. Gráficos com movimento** (`src/ui/graficos.tsx`; todos os componentes, em todos os apps)

Pergunta que cada gráfico responde não muda; muda só como ele aparece e se atualiza.
- **Ao abrir** (uma vez, quando o gráfico entra na tela): barras crescem da base, linhas se
  desenham da esquerda para a direita, pontos surgem em seguida, barras de `Indicadores` e
  `Barras100` se preenchem; 0,4 s (dentro do limite de 0,2 a 0,6 s).
- **Ao trocar de ano, aba ou filtro**: barras, linhas e pontos se movem da posição antiga para a
  nova (0,4 s). Séries que entram ou saem esmaecem. O valor do `NumeroQueConta` ao lado já conta;
  sem mudança em cima dele.
- **Sem animação**: com "reduzir movimento", tudo aparece direto; ao passar o mouse ou focar, a
  dica aparece sem atraso.
- Não animar o que muda a cada tecla ou a cada passagem do mouse (dica, destaque da coluna).
- A animação não pode esconder valor: no fim do movimento, a posição é a exata, e "Ver os números"
  e a leitura ao lado já mostram o valor final desde o primeiro instante.
- Para o movimento funcionar na troca, o gráfico não pode ser remontado: as telas não colocam a
  `key` do ano no componente e o mesmo gráfico recebe os dados novos.
- Implementação a critério do Desenvolvedor, desde que funcione nos navegadores atuais (o
  `polyline` do `Linhas` não anima por CSS). A sugestão é um gancho de interpolação com
  `requestAnimationFrame`, com a conta da interpolação em função pura e teste.

**7. Estados**: nenhuma tela ganha ação nova que grave dados, então não há novos estados de
gravação ou erro. Vazio, sem dados e `null` continuam como a habilidade `graficos` manda.

### Regras de negócio (com teste)
1. O estado dos grupos do menu (aberto ou fechado, o que a pessoa escolheu) é calculado por função
   pura: a tela atual sempre vem aberta; a escolha da pessoa vale para os demais; sem escolha,
   só o grupo da tela atual abre. Teste: caminho em grupo recolhido abre; escolha lembrada vale;
   app sem grupos não tem cabeçalho.
2. Nenhum grupo de nenhum manifesto tem o mesmo nome do app (teste sobre `MODULOS`).
3. Todo app ativo tem ícone próprio e cor própria no mapa único; dois apps não compartilham o
   ícone nem a cor (teste sobre o mapa e `globals.css`).
4. As cores lilás e oliva passam de 4,5:1 sobre o fundo e o cartão nos dois temas (teste de
   contraste com os valores da identidade visual) e ficam a pelo menos a diferença de tom das
   demais cores de app.
5. Pendências da tela inicial têm `app`; o agrupamento mantém a ordem dos apps do menu e põe a
   plataforma por último (função pura com teste).
6. A formatação do mês só põe maiúscula na primeira letra ("Novembro de 2026").
7. A interpolação dos gráficos é função pura com teste (início, meio, fim; série que entra ou sai;
   "menos movimento" retorna o valor final direto).
8. O menu continua mostrando só o que o `Autorizador` permite (os testes de navegação atuais
   continuam passando).

### Fica de fora
- Barra do topo com busca (issue #117).
- Reorganizar os 7 grupos do Orçamento (sugestão abaixo); mudar regra, permissão, aba ou número.
- Biblioteca de gráficos ou de animação; som.
- Formulários: não foram avaliados e não mudam.

### Frentes
`telas` (menu, rodapé, ícones, cores, tela inicial, atalhos, tabela, textos) e `graficos`
(movimento). Sem `regras e dados` nem `infraestrutura`: nenhuma aba nova. Muda o Núcleo `src/ui/`
(`casca.tsx`, `graficos.tsx`, `tabela-dados.tsx`, `pagina.tsx`, `icones.tsx`, menu do usuário),
`src/plataforma/navegacao.ts` e `globals.css`, como a proposta pede; o único módulo tocado é o
nome do grupo em `src/modulos/projetos/manifesto.ts` e a seção das telas do Painel geral do
Orçamento (agrupar blocos, sem alterar conteúdo).

### Entrega
Uma entrega, em passos com commits separados: (1) cores e ícones por app, mapa único, testes;
(2) menu com níveis e grupos recolhíveis, rodapé compacto; (3) tela inicial (pendências por app,
cartões iguais, textos); (4) atalhos de seção e Painel geral; (5) tabelas largas; (6) movimento dos
gráficos. No fim, atualiza a tabela "Movimento" da habilidade `telas` (esmaecer e pontos que se
movem passam a existir), a habilidade `graficos`, "Cores por app" e a estrutura do menu em
`docs/identidade-visual.md`. Se ficar grande demais para conferir, o PR diz onde cortar (a ordem
acima já é a de corte: 6 e 5 por último).

### Melhorias sugeridas (a Diretoria decide; não entram nesta entrega)
- Reagrupar o menu do Orçamento em menos grupos (por exemplo, juntar "Execução" e "Tesouraria", e
  "Histórico" com os painéis), se depois da mudança o menu ainda parecer longo.
- Mostrar na grade da tela inicial o número de pendências de cada app (a identidade visual já prevê).
- Botão "Recolher todos os grupos" no menu.

### Decisões tomadas sozinho (custo se estiverem erradas)
- **Só o app atual abre**; os outros ficam numa linha. Custo: um clique a mais para trocar de app.
- **"Sair" fica dentro do menu do usuário.** Custo: um clique a mais para sair; se incomodar, o
  botão volta ao rodapé.
- **Grupo "Projetos" renomeado para "Ideias e projetos".** Nome é troca de uma linha.
- **Ícones novos** (aperto de mãos para Parcerias, bandeira com marcos para Projetos). Custo:
  trocar o desenho.
- **Atalhos de seção em vez de abas.** Custo: se a Diretoria preferir abas, é refazer o leiaute do
  Painel geral.
- **Primeira coluna fixa e sombra nas tabelas largas.** Custo: ajuste de componente.
- **Duração 0,4 s e movimento ao abrir e ao trocar.** Custo: um número.
- **Sem ADR**: não há decisão de arquitetura (só interface e `localStorage`, como o `elo-menu`).

### Critérios de pronto (na prévia)
1. Orçamento no perfil Diretoria: app, grupo e tela se distinguem de relance, nos dois temas; o
   grupo da tela atual vem aberto, os outros recolhidos, e todo o menu cabe sem rolar; abrir um
   grupo, navegar e voltar mantém a escolha.
2. O rodapé ocupa uma linha; tema, versão e "Sair" estão no menu do usuário, que abre pelo teclado
   e fecha com Esc.
3. Orçamento, Parcerias e Projetos têm ícones diferentes e cores petróleo, lilás e oliva. O oliva
   não se confunde com o verde de "Tudo em dia" e de "Aprovado" nos dois temas (conferir também com
   simulação de daltonismo do navegador, sem depender só da cor: o nome e o ícone sempre vêm).
4. Nenhum grupo repete o nome do app (Projetos mostra "Ideias e projetos").
5. Na tela inicial, cada pendência tem o ícone e a cor do app, as do mesmo app estão juntas, e os
   cartões da grade têm a mesma altura.
6. A tela de entrada não cita "em breve, a avaliação diagnóstica"; o calendário mostra
   "Novembro de 2026".
7. O Painel geral do Orçamento tem a faixa "Neste painel" com 5 atalhos que levam às seções.
8. O "Resumo dos exercícios" mostra a sombra e a dica de que há mais colunas à direita.
9. No Painel geral, ao trocar o ano, barras e linhas se movem até os novos valores; ao abrir, elas
   aparecem crescendo. Com "reduzir movimento" ligado, tudo aparece direto e completo.
10. No celular, o menu continua abrindo como botão, os grupos recolhem e nada passa da largura.

## Cadastro do encarregado de dados (DPO) no Núcleo (proposta #168)

**Objetivo**: cada instituição registra no Elo quem é o seu encarregado de dados (DPO), como a LGPD
exige. O DPO pode ser **pessoa física** (alguém do quadro) ou **pessoa jurídica** (assessoria
externa). **Para quem**: a Diretoria cadastra e mantém; todas as pessoas que entram no Elo podem
ver quem é o encarregado e como falar com ele. **Origem**: pendência #69, respondida em 15/11/2026.
**Frentes**: telas e regras e dados. Sem infraestrutura. Muda o Núcleo (aba nova, permissão nova,
tela nova), a pedido da proposta. Não precisa de ADR: é uma aba comum do Núcleo.

### Usuários e permissões
| Quem | Vê | Altera |
| --- | --- | --- |
| Diretoria (`core.dpo.gerenciar`, nova, escopo global) | Nome, documento e e-mail, atual e histórico | Cadastra, corrige e troca |
| Qualquer pessoa logada | Só nome e e-mail do encarregado atual (na página Ajuda) | Nada |
| Administrador da plataforma | Como qualquer pessoa logada | Nada (a Diretoria é dona deste dado) |

`PERMISSOES_INICIAIS` ganha `{ perfil: 'diretoria', permissao: 'core.dpo.gerenciar' }`; "Preparar
estrutura" já grava permissões novas em planilhas existentes.

### Entidade: aba `Encarregados` (planilha `nucleo`, `definirTabela`)
| Coluna | Tipo | Sigilo |
| --- | --- | --- |
| `nome` | texto obrigatório (pessoa ou razão social) | — |
| `tipo` | `fisica` ou `juridica` (obrigatório) | — |
| `documento` | só dígitos, 11 (CPF) ou 14 (CNPJ) | `pessoal` |
| `email` | e-mail válido, minúsculas | — |
| `inicio` | data em que passou a valer | — |
| `fim` | data em que deixou de valer (vazio = atual) | — |

Usa as colunas-padrão (`ativo`, versão). Nada é apagado: trocar o encarregado encerra o registro
anterior (`fim`, `ativo = FALSE`) e cria outro.

### Regras de negócio (cada uma com teste)
1. Só quem tem `core.dpo.gerenciar` cadastra, corrige ou troca; quem não tem recebe `ErroPermissao`
   (testar Diretoria, Administrador, Financeiro e Leitura).
2. Existe no máximo **um encarregado atual** (sem `fim`). Cadastrar com outro já atual é recusado
   com a mensagem "Já existe um encarregado. Use Trocar encarregado."
3. O tipo decide o documento: `fisica` exige CPF com 11 dígitos e dígitos verificadores corretos;
   `juridica` exige CNPJ com 14 dígitos e dígitos verificadores corretos. O que a pessoa digita
   pode ter pontos, barra e traço; grava-se só dígitos.
4. E-mail obrigatório e válido. Nome obrigatório.
5. **Corrigir dados** altera o registro atual (com a versão lida) e audita as colunas alteradas.
6. **Trocar encarregado** encerra o atual com `fim` = data da troca e cria o novo com `inicio` igual
   a essa data, nas duas gravações auditadas. A data não pode ser anterior ao `inicio` do atual.
7. Auditoria (`registrarAuditoria`) em toda gravação, com as colunas, nunca os valores. Abrir a tela
   de administração, que mostra o documento (coluna `pessoal`), registra `acao: 'leitura'`. A
   página Ajuda mostra só nome e e-mail e não gera auditoria.
8. A leitura para a página Ajuda passa pelo `Autorizador`: devolve apenas `nome` e `email`, nunca
   `documento`, para quem não tem a permissão (testar que o documento não vaza).
9. Sem encarregado cadastrado, a Ajuda mostra o aviso da seção Telas; nada quebra.
10. A demonstração começa **sem** encarregado (para a Diretoria ver o estado vazio); os testes usam
    dados de `tests/apoio/dados-teste.ts`, com CPF e CNPJ de teste válidos gerados no próprio teste.

### Telas
**Administração › Encarregado de dados** (`/admin/encarregado`), no menu Administração para quem
tem a permissão.
1. **Quem e caminho**: a Diretoria quer registrar ou trocar o encarregado. Cadastro inicial: 2
   cliques (abrir o formulário, enviar). Trocar: 2 cliques e a confirmação.
2. **Primeira dobra**: `CabecalhoPagina` ("Encarregado de dados", "A LGPD pede que a instituição
   indique quem cuida dos dados pessoais e recebe pedidos dos titulares."). Abaixo, o cartão do
   encarregado atual (nome, tipo, documento, e-mail, "desde dd/mm/aaaa"). Ações: **Corrigir dados**
   e **Trocar encarregado**. Depois, o histórico em `TabelaDados` (nome, tipo, de, até).
3. **Componentes de `src/ui/`**: `CabecalhoPagina`, `JanelaFormulario`, `Campo`, `BotaoEnviar`,
   `FormularioConfirmado`, `TabelaDados`. Nenhuma peça nova.
4. **Estados**:
   - Vazio: "Nenhum encarregado cadastrado. Cadastre quem a instituição indicou para a LGPD." e o
     botão **Cadastrar encarregado**.
   - Gravando: "Salvando…". Gravou: "Encarregado salvo." Erro: a mensagem da regra (ex.: "CPF
     inválido. Confira os 11 números."), com o formulário aberto e o que foi digitado mantido.
   - Conflito de versão (outra pessoa mexeu): "Os dados mudaram enquanto você editava. Reabra e
     tente de novo."
   - Sem permissão: redireciona para o início, como as demais telas de administração.
5. **Formulário**: campos `Tipo` (opções "Pessoa física" e "Pessoa jurídica", obrigatório), `Nome`
   ("Nome da pessoa" ou "Razão social", muda conforme o tipo), `CPF` ou `CNPJ` (rótulo muda com o
   tipo; dica "Pode digitar com pontos e traço."), `E-mail` (dica "Para onde os titulares vão
   escrever."). Na troca, também `Data da troca` (hoje por padrão).
6. **Ação sem volta**: **Trocar encarregado** pede confirmação: "O encarregado atual será
   encerrado nesta data e o novo passa a valer. O histórico fica guardado."
7. **Celular e teclado**: campos em coluna única; cartão e ações empilham; ordem do teclado: tipo,
   nome, documento, e-mail, enviar; a janela fecha com Esc.
8. Sem gráficos.

**Ajuda** (`/ajuda`): bloco novo "Encarregado de dados (LGPD)" com nome e e-mail como link
`mailto:`. Sem cadastro: "A instituição ainda não indicou o encarregado de dados." Para a Diretoria
o aviso acrescenta o link "Cadastrar".

**Sugestões de melhoria (a Diretoria decide)**: (a) avisar a Diretoria no início quando não há
encarregado; (b) usar nome e e-mail do encarregado no termo de adesão e na política de privacidade
(hoje `[a preencher]`); (c) campo de telefone.

### Fica de fora
Termo de adesão e política de privacidade preenchidos automaticamente; avisos ao titular; registro
de pedidos de titulares; DPO da Operadora (é da Rede, `docs/especificacao-rede.md`); ligar o
encarregado a uma `Pessoa` do Cadastro Único.

### Entregas
Uma só, pequena: aba, permissão, casos de uso com testes, tela de administração e bloco na Ajuda.
Arquivos prováveis: `src/nucleo/estrutura/tabelas.ts` (`Encarregados` em `TABELAS_DO_NUCLEO`),
`dados-iniciais.ts`, `src/nucleo/encarregado/` (casos de uso e testes), `src/app/(elo)/admin/
encarregado/`, `src/app/(elo)/ajuda/page.tsx`, menu de Administração, manual.

### Critérios de pronto (conferência na prévia)
1. Como Diretoria, em Administração aparece "Encarregado de dados" com o estado vazio.
2. Cadastrar pessoa física com CPF inválido mostra o erro e mantém o que foi digitado; com CPF
   válido, salva e o cartão aparece.
3. Trocar por uma pessoa jurídica (CNPJ válido) mostra o novo no cartão e o anterior no histórico.
4. Em Ajuda, qualquer perfil vê nome e e-mail, sem o documento.
5. Perfis sem a permissão não veem o item de menu e são redirecionados ao abrir o endereço.
6. `npm run verificar` e `npm run build` verdes.

### Decisões tomadas sozinho (e o custo se estiverem erradas)
- **Só a Diretoria altera** (a proposta diz "Diretoria"). Se o Administrador também deveria, é uma
  linha em `PERMISSOES_INICIAIS`.
- **Histórico em vez de sobrescrever** (regra "nada é apagado"). Se bastar um registro só, é uma
  simplificação pequena, mas se descobrirmos depois que precisávamos do histórico não dá para
  recuperá-lo.
- **Documento com sigilo `pessoal` e fora da Ajuda**: CPF de pessoa física é dado pessoal. Se a
  Diretoria quiser o documento público (CNPJ costuma ser), muda só a Ajuda.
- **Validação dos dígitos verificadores** do CPF e do CNPJ. Custo: recusa documentos de teste
  inventados; os testes geram números válidos.
- **E-mail do encarregado visível a todos os logados** (a LGPD pede divulgação dos dados de contato).
- **Demonstração sem encarregado**, para mostrar o estado vazio.

## Ajuda em dia e manual em PDF gerado da Ajuda (proposta #232, ADR-040)

### Objetivo e para quem
A Ajuda (Suporte › Ajuda) é a **fonte única** do manual. Hoje faltam telas nela (Saúde, Educação,
Comunicação com Instagram e Gmail, Projetos, Parcerias, Agenda, Pessoas, Indicadores, Fichas de
serviço, Feriados e outras) e o PDF (`public/manual/manual-elo.pdf`, de 06/11/2026) é um arquivo
editado à parte. Passa a existir: (1) Ajuda cobrindo toda tela do menu; (2) manual completo gerado
da própria Ajuda, sem arquivo separado. Para todos os perfis (Ajuda) e para quem treina ou compartilha
(manual).

### Decisões da Diretoria
- **Manual completo para todo mundo** (21/11/2026, comentário na issue): o PDF traz todos os
  assuntos, cada um com "Para: <perfis>". A Ajuda na tela continua filtrada pelo perfil.
- O documento "Manual do Elo" no Claude Docs deixa de ser mantido.

### Usuários e permissões
- Ajuda (`/ajuda`): qualquer pessoa logada; cada assunto aparece só para quem tem a permissão da
  tela (como hoje).
- Manual (`/ajuda/manual`): qualquer pessoa logada, **todos** os assuntos. Não há dado de atendido,
  salário nem valor de instituição na Ajuda, só texto de instrução e o nome e e-mail público do
  encarregado de dados. Quem não está logado é levado a `/entrar`.
- Nenhuma permissão nova, nenhuma aba nova, nenhuma gravação nem auditoria.

### Regras (cada uma com teste)
1. **Fonte única de conteúdo**: os assuntos saem de `src/app/(elo)/ajuda/assuntos.tsx`
   (`montarAssuntos`), usado pela Ajuda e pelo manual. Cada assunto declara `id`, `titulo`, `resumo`,
   `conteudo`, `atalhos` e a(s) **permissão(ões)** que dão acesso à tela (`permissoes`).
2. **"Para:" calculado**, nunca digitado: os perfis de cada assunto vêm das permissões dele cruzadas
   com `PERMISSOES_INICIAIS`; assunto sem permissão (Primeiros passos, Dúvidas) diz "Para: todos os
   perfis". Teste: mudar a permissão de um perfil muda o "Para:" do manual.
3. **Ajuda filtrada ⊆ manual**: para qualquer perfil, os assuntos da Ajuda são um subconjunto do
   manual, na mesma ordem e com o mesmo texto.
4. **Cobertura**: todo item de menu que `navegacaoDoUsuario` produz para um usuário com todas as
   permissões tem um assunto cujos `atalhos` (ou `cobre`, lista de rotas) o alcança. O teste falha
   com o nome da tela sem assunto. Exceções (telas só de apoio) ficam numa lista no teste, com o
   motivo escrito, para a Diretoria ver.
5. **Sem nomes próprios** nos textos (teste `sem-nomes-proprios` já cobre `src/`).
6. **PDF não é arquivo do repositório**: `public/manual/manual-elo.pdf` é removido; nenhum link
   aponta para ele.
7. O manual mostra o nome da versão publicada (`textoVersao()`) e a data da geração, para quem
   imprime saber de que versão é.

### Telas
**Ajuda (`/ajuda`)** — quem quer saber como fazer algo numa tela. Caminho mais curto: Ajuda → chip do
assunto → passo a passo → atalho para a tela (3 cliques). Primeira dobra: a faixa "Manual completo"
e os chips de assuntos; ação principal: **"Baixar o manual (PDF)"** (botão secundário, como hoje).
Componentes: `CabecalhoPagina`, `LinkBotao`, `Aviso`; nenhuma peça nova. Cada assunto passa a mostrar
uma linha discreta "Para: Diretoria, Financeiro" (a lista inteira, mesmo quando a pessoa só vê o
assunto por um deles). Estados: sem assuntos além de "Primeiros passos" não é vazio, é normal;
sem permissão não se aplica (sempre há "Primeiros passos").

**Manual (`/ajuda/manual`)** — página de leitura própria para impressão, em nova aba.
- Primeira dobra: capa com nome da plataforma, instituição, versão, data; barra "Salvar como PDF"
  (botão principal grafite, abre a janela de impressão do navegador) e a dica "Na janela que abrir,
  escolha Salvar como PDF em Destino". Voltar à Ajuda: link na barra. A barra não sai no papel.
- Depois: índice com todos os assuntos (âncoras, e números de página não, pois o navegador não os dá)
  e cada assunto com título, "Para:", passo a passo e, no lugar dos botões de atalho, o caminho em
  texto ("Menu › Orçamento › Previsão do ano").
- Impressão: cada assunto começa em página nova; título nunca fica sozinho no fim da página; tema
  claro sempre; tudo aberto (sem `<details>` fechado); links com o endereço escrito só na capa.
- Celular: a página lê em coluna única; o botão "Salvar como PDF" fica em largura total.
  Teclado: o botão é o primeiro foco; âncoras do índice funcionam por Tab e Enter.
- Erro: se o navegador bloquear a abertura da aba, o link comum (`target="_blank"`) continua
  funcionando; a página também abre com `Ctrl+P`.

**Textos novos de assunto** (conteúdo faltante, a escrever pelo Desenvolvedor, no estilo dos
existentes: passos curtos, do ponto de vista de quem usa): Agenda e busca; Pessoas (cadastro,
vínculo com serviço, documento); Indicadores; Fichas de serviço; Saúde (painel, avaliação CER);
Educação (painel, avaliação); Projetos; Parcerias; Comunicação (Instagram, Gmail, avisos por
e-mail já publicados); Administração (Feriados, Encarregado de dados, Estrutura das planilhas).
O Desenvolvedor lista as telas do menu no começo de cada entrega e cobre as que faltam.

**Sugestões de experiência de uso** (a Diretoria decide; não entram sem aprovação):
a) busca por palavra dentro da Ajuda; b) botão "Imprimir só este assunto" em cada assunto.

### Fica de fora
- PDF gerado no servidor ou no build (biblioteca de PDF) e numeração de páginas (ADR-040).
- Telas de propostas ainda não entregues (#228 a #231 e outras especificações abertas): cada
  entrega delas atualiza a Ajuda no próprio PR, como diz a metodologia.
- Traduções, vídeos e capturas de tela.
- Mudar o Núcleo, capacidades ou módulos: só a Ajuda (`src/app/(elo)/ajuda/`), um teste novo
  em `tests/plataforma/` e `docs/manual/README.md`.

### Frentes
`telas` (Ajuda, página do manual, estilos de impressão) e `regras e dados` (teste de cobertura e
"Para:" calculado). Sem infraestrutura.

### Entregas
1. **Estrutura**: extrair os assuntos atuais para `assuntos.tsx` com `permissoes`, "Para:", página
   `/ajuda/manual`, botão trocado, PDF antigo removido, testes das regras 1 a 4 e 6 e 7.
2. **Conteúdo, parte 1**: Agenda e busca, Pessoas, Indicadores, Fichas de serviço, Administração
   (Feriados, Encarregado, Estrutura).
3. **Conteúdo, parte 2**: Saúde, Educação, Projetos, Parcerias, Comunicação.
(Cada entrega é conferível na prévia; sem sub-issues, para manter a ordem simples.)

### Critérios de pronto (na prévia)
1. Como Diretoria, em Suporte › Ajuda há um assunto para cada item do menu; com um perfil limitado
   (ex.: Funcionário) só aparecem os assuntos dele.
2. "Baixar o manual (PDF)" abre uma aba com capa, versão, índice e **todos** os assuntos, cada um
   com "Para:"; "Salvar como PDF" abre a janela de impressão e o resultado tem um assunto por página.
3. O manual aberto por um perfil limitado traz os mesmos assuntos que o da Diretoria.
4. Não existe mais `manual-elo.pdf`; `npm run verificar` e `npm run build` verdes.

### Decisões tomadas sozinho (e o custo se estiverem erradas)
- **PDF pela impressão do navegador**, sem biblioteca de PDF (ADR-040). Custo: a pessoa dá um clique a
  mais ("Salvar como PDF") e o arquivo não tem numeração de página; gerar PDF de verdade depois exige
  biblioteca e reescrever o conteúdo em outro formato, cerca de uma entrega.
- **Manual para qualquer pessoa logada**, não público: evita expor passo a passo na internet. Se a
  Diretoria quiser mandar a novas instituições antes do acesso, é preciso uma cópia publicada.
- **"Para:" calculado das permissões**: nunca desatualiza, mas lista perfis pelo nome interno
  (Diretoria, Financeiro…); se algum nome ficar estranho no papel, ajusta-se um rótulo.
- **Três entregas**, conteúdo em duas partes, para a Diretoria conferir textos em blocos menores.
- **Teste de cobertura com lista de exceções**: se a lista crescer sem motivo, a Ajuda volta a ficar
  para trás; o PR de cada entrega mostra a lista.

## Família "Avaliações" no menu e formulários uniformes (proposta #223)

Especificada em 21/11/2026. Decisões da Diretoria de 20/11/2026 na issue; o que o Arquiteto decidiu sozinho está listado no PR.

### Objetivo e para quem

Quem avalia nos três eixos (Assistência Social, Educação, Saúde) e quem navega entre eles. Os três apps hoje aparecem soltos
no menu, têm cabeçalhos de formulário diferentes e só a Assistência Social tem a tela "Instrumentos".

### Entregas (ordem de construção)

1. **Menu em família** (Núcleo e composição; ADR-037): item "Avaliações" com os três apps dentro, no menu lateral e nos cartões
   do início, e o nome "Assistência Social" no lugar de "Avaliação de Serviços Sociais".
2. **Tela Instrumentos em Educação e Saúde** (cada uma na própria pasta).
3. **Cabeçalho uniforme "Quem e quando"** nos formulários de Assistência Social e Educação.

Cada entrega é conferível sozinha na prévia. A 1 não depende das outras; a 2 e a 3 mexem em pastas de módulo diferentes
e podem andar em paralelo.

### Usuários e permissões

Nada novo. O grupo "Avaliações" aparece para quem vê ao menos um dos três apps, e cada app dentro dele aparece só para quem tem a
permissão de acesso dele (`avaliacao.acessar`, `educacao.acessar`, `saude.acessar`). A tela Instrumentos de Educação e Saúde
usa a permissão de avaliar do app (`educacao.avaliar`, `saude.avaliar`), como a da Assistência Social usa `avaliacao.avaliar`;
quem só tem acesso de leitura continua vendo "Sobre o instrumento" e o painel.

### Entidades

Nenhuma aba nova nem alterada. Nenhuma coluna nova.

### Regras de negócio (com teste)

1. **Família no manifesto.** O manifesto do módulo ganha o campo opcional `familia` (id da família, por exemplo `avaliacoes`).
   O Núcleo guarda o nome e o ícone de cada família num mapa único (como `ICONE_DO_APP`). Família desconhecida no manifesto é
   erro de validação do registro de módulos.
2. **Montagem do menu.** A navegação agrupa os apps com a mesma `familia` num único item de família, na posição do primeiro app
   dela; apps sem família ficam como hoje. Família sem nenhum app visível para a pessoa não aparece. Teste: perfil com os três,
   com um só (a família aparece com um app dentro) e sem nenhum (some).
3. **Atalhos e ordem.** Dentro da família a ordem é Assistência Social, Educação, Saúde (ordem de `familia` no mapa, não alfabética).
4. **Nome.** O manifesto de `avaliacao` passa a ter `nome: 'Assistência Social'`. O texto "Avaliação de Serviços Sociais" some de
   menu, cartão, título de página (`metadata.title`), trilha de navegação, ajuda, textos de permissão e comentários. Os
   identificadores (`id: 'avaliacao'`, schema `avaliacao`, rota `/avaliacao`, permissões `avaliacao.*`, planilha
   `avaliacao_assistencia`) **não mudam**: endereço e permissões salvos continuam valendo. Teste: nenhum arquivo em `src/` e na
   ajuda contém o nome antigo (documentos internos como ADR e especificação podem citá-lo como histórico).
5. **Instrumentos de Educação** (`/educacao/instrumentos`): uma linha por instrumento de `INSTRUMENTOS_EDUCACAO` (os três que já
   existem), com nome, versão, nº de dimensões e itens, e a ação "Aplicar a uma pessoa" levando a `/educacao/nova?instrumento=<código>`
   (o formulário abre com o instrumento já escolhido; a Educação escolhe o instrumento no próprio formulário). Pedir um
   instrumento que não existe ignora o parâmetro.
6. **Instrumentos de Saúde** (`/saude/instrumentos`): uma linha só, o CER, com a versão em uso (a `atual` de `instrumentosDoCer`),
   nº de dimensões e itens, a ação "Aplicar a uma pessoa" (`/saude/nova`) e o link "Sobre o instrumento" (`/saude/sobre`).
7. **"Sobre o instrumento" não muda** em Educação e Saúde. Fica também acessível pela linha da tela Instrumentos.
8. **Cabeçalho uniforme.** Os formulários de aplicação de Assistência Social e de Educação passam a abrir com a seção
   "Quem e quando" no mesmo leiaute do da Saúde (cartão, título de seção, grade de campos no componente `Campo`,
   obrigatórios marcados, mesmos textos de dica e de erro). Campos que o eixo tem a mais (Educação: instrumento; Assistência Social:
   tipo inicial/anual) entram na mesma grade. A Saúde não muda.
9. **Sigilo da Assistência Social preservado.** Na escolha da pessoa (busca e lista) o nome aparece, como hoje. Escolhida a pessoa, o
   cabeçalho mostra só as iniciais ("Iniciais que aparecem na avaliação: XX. O nome não é mostrado nas telas da avaliação."), e
   ao continuar um rascunho ou corrigir só as iniciais, nunca o nome. Nenhuma tela de avaliação, painel, comparativo ou ficha da
   Assistência Social mostra nome. Teste: a página e o formulário continuam sem o nome completo da pessoa depois de escolhida.
10. **Formulário "Nova avaliação" da Assistência Social** (`/avaliacao/nova`, identificação por iniciais digitadas, sem escolha de
    pessoa): só o bloco de identificação ganha o título "Quem e quando" e a grade com `Campo`; os campos e as regras de validação não mudam.

### Telas

**1. Menu e início**

- Quem usa e o que quer: qualquer pessoa que avalia e quer ir de um eixo a outro. Caminho: 2 cliques até uma tela de um app
  (abrir o app dentro de "Avaliações" e escolher a tela); o grupo da tela atual já vem aberto.
- Menu lateral, três níveis: **Avaliações** (ícone próprio) → **Assistência Social / Educação / Saúde** → telas do app (com as
  seções "Avaliar" e "Acompanhar", como hoje). Só o app da tela atual vem expandido; a família da tela atual vem aberta; a escolha da
  pessoa de abrir ou fechar é lembrada no navegador (mesmo mecanismo dos grupos do menu).
- Componentes: `src/ui/casca.tsx` ganha o nível de família (mudança no Núcleo, pedida pela proposta) usando `grupos-do-menu.ts` e
  `ICONES`; a cor de destaque continua a do app da tela atual (`data-app`); a família sem tela aberta usa a cor padrão.
- Menu recolhido (só ícones): mostra o ícone de "Avaliações" e, ao clicar, leva à primeira tela do primeiro app visível, como os
  demais itens.
- Início: no lugar dos três cartões, **um cartão "Avaliações"** com a descrição "Avaliação de evolução das pessoas atendidas:
  Assistência Social, Educação e Saúde." e três atalhos, um por app, cada um levando à tela inicial do app. Pendência vencida de
  qualquer um dos três apps destaca o cartão da família (anel pulsante) e o atalho do app. O painel de pendências já separa por
  app e não muda.
- Estado sem permissão: quem não tem nenhum dos três não vê o item nem o cartão. Com um app só, vê a família com esse app.
- Celular: o menu em gaveta mostra os três níveis; alvos de toque de 44 px; teclado: Tab percorre na ordem visual, e os botões que
  abrem/fecham levam `aria-expanded` (como hoje).
- Trilha de navegação das páginas dos três apps: Início › Avaliações › <app> › tela. "Avaliações" na trilha não é link
  (não existe página própria da família).

**2. Instrumentos (Educação e Saúde)**

- Quem usa: quem avalia e quer escolher o instrumento ou ler sobre ele. Primeira dobra: título "Instrumentos" e a tabela; ação
  principal "Aplicar a uma pessoa" (1 clique até o formulário).
- Componentes: `CabecalhoPagina`, `Secao`, `tabela`, `LinkBotao` (`pequeno`), `EstadoVazio`: os mesmos da tela da Assistência Social.
  Colunas: Instrumento, Versão, Domínios e itens, Ações. Na Educação, "Serviço" não entra (o instrumento é escolhido pelo serviço da
  pessoa no formulário).
- Texto de apoio: Educação: "Os três instrumentos de avaliação de evolução de Educação, com escala de 0 a 3."; Saúde: "O instrumento
  do CER, na versão em uso, com escala de 0 a 3."
- Estados: vazio não existe (instrumentos fixos no código); sem permissão para avaliar: redireciona para "Sobre o instrumento"
  (igual às telas de Nova avaliação). Nada grava nesta tela.
- Ordem do menu: Avaliações, Nova avaliação, **Instrumentos** (seção Avaliar), como na Assistência Social; "Sobre o instrumento"
  segue em Acompanhar.
- Celular: tabela com rolagem lateral (componente `tabela.moldura`).

**3. Cabeçalho "Quem e quando"**

- Quem usa: quem começa uma avaliação e precisa dizer de quem, onde e quando. Caminho mais curto: escolher a pessoa já sugere
  serviço (e instrumento, na Educação, quando há um só) e a data de ingresso quando o vínculo tem entrada.
- Primeira dobra: a seção "Quem e quando" e, no alto da página, os totais ao vivo onde o eixo já os tem. Ação principal do
  formulário não muda ("Salvar rascunho" / "Concluir e assinar" ou o rótulo atual de cada app).
- Grade: pessoa, serviço, depois os campos do eixo (instrumento ou tipo), datas. Em tela estreita uma coluna; rótulo sempre visível;
  obrigatórios marcados; erro de campo ao lado do campo, e um erro de gravação mantém tudo o que foi digitado ("O que você
  respondeu continua na tela.").
- Pessoa fixa (continuar rascunho ou corrigir): campo desabilitado, como na Saúde; na Assistência Social mostra as iniciais.
- Componentes: `Campo` e `estiloEntrada` de `src/ui/campo.tsx` (já usados pela Saúde). Não falta peça em `src/ui/`.
- Código: a proposta pede o mesmo leiaute, não o mesmo código. **Não se cria componente compartilhado** (módulo não importa
  módulo, e o Núcleo não deve conhecer o formulário de avaliação): cada app reescreve a sua seção seguindo a da Saúde.
- Sugestão de melhoria (não está na proposta, para a Diretoria decidir): campo de busca por nome também na Saúde, hoje só uma lista.

### Fica de fora

Mudar a regra de sigilo da Assistência Social; componente único de formulário entre os três apps; mudar "Sobre o instrumento";
página própria da família "Avaliações"; painel comum aos três eixos; renomear rota, schema, permissões ou planilha da Assistência
Social; mudanças no formulário da Saúde.

### Frentes

- **telas** (as três entregas): menu, cartão, tela Instrumentos, seção "Quem e quando", textos do nome novo.
- **regras e dados** (entrega 1): campo `familia` no manifesto, montagem do menu e testes; entrega 2: leitura dos instrumentos
  (sem aba nova).
- **infraestrutura**: nenhuma.

Mudança no Núcleo, pedida pela proposta: `src/nucleo/modulos/manifesto.ts` (campo `familia`), `src/plataforma/navegacao.ts`,
`src/ui/casca.tsx` e o cartão em `src/app/(elo)/page.tsx`. Os três manifestos ganham `familia: 'avaliacoes'`; o de `avaliacao`
também o nome novo.

### Critérios de pronto

- Entrega 1: na prévia, o menu mostra "Avaliações" com os três apps; abrir um app mostra as telas dele; a Assistência Social
  aparece com o nome novo no menu, no cartão, na trilha e nos títulos; perfil de Conselho (só painel) vê só o que pode; o início
  tem um cartão "Avaliações" com três atalhos.
- Entrega 2: Educação e Saúde têm "Instrumentos" no menu; Educação lista os três instrumentos, Saúde o CER com a versão em uso;
  "Aplicar a uma pessoa" abre o formulário (na Educação, já com o instrumento escolhido) e "Sobre o instrumento" abre como antes.
- Entrega 3: os formulários dos três apps têm a mesma seção "Quem e quando"; na Assistência Social o nome aparece só ao buscar
  a pessoa e, depois de escolhida, só as iniciais; um erro ao gravar não apaga o que foi digitado.
- `npm run verificar` e `npm run build` verdes.

## Navegação da Administração: menu por assunto, ação principal primeiro e exclusão bloqueada (proposta #382)

### Objetivo e para quem
Três melhorias de navegação, sem mudar nenhuma regra de negócio: (1) o menu "Administração" agrupado por
assunto, como a seção "Apps"; (2) a ação principal à frente nos cabeçalhos com cadastro em lote;
(3) o botão de excluir avisa, antes da confirmação, quando a exclusão já se sabe impossível. Para quem
usa a Administração (diretoria, coordenação de serviço, departamento pessoal etc.).

### Usuários e permissões
Nada muda: cada item continua aparecendo só para quem tem a permissão de hoje (`navegacao.ts`), e o
servidor continua recusando a exclusão com vínculo (`excluirArea`, `excluirServico`). O bloqueio na tela é
só um aviso antecipado; não substitui a regra.

### Entidades
Nenhuma aba nova ou alterada. Mudança no Núcleo (a Diretoria aprova ao aprovar este PR): `src/ui/casca.tsx`,
`src/ui/grupos-do-menu.ts`, `src/ui/confirmar.tsx` e `src/nucleo/acesso/gestao.ts`.

### Regras de negócio (cada uma com teste)
1. **Grupos do menu.** Os itens de Administração ganham o assunto (`secao`):
   - **Pessoas e acesso:** Acessos, Encarregado de dados.
   - **Estrutura:** Áreas, Serviços, Feriados.
   - **Gestão de pessoas:** Cargos, Modelos de etapas, Vagas e candidatos.
   - **Sistema:** Conexão com o banco, Atualização do Elo.
   A ordem dentro de cada grupo e a regra de quem vê cada item não mudam.
2. **Quando agrupar.** Com 5 itens ou menos, a lista continua simples, sem títulos (perfil com poucos
   itens não gasta clique à toa). Com 6 ou mais, aparecem os grupos. Grupo vazio não aparece.
3. **Abre e fecha.** Mesma regra dos grupos de app (`grupoAberto`): o grupo da tela atual fica aberto;
   nos demais vale a escolha da pessoa, lembrada no navegador (`chaveDoGrupo('administracao', título)`);
   sem escolha, recolhido. Alerta "Atualizar" de "Atualização do Elo" aparece também no título do grupo
   "Sistema" quando ele está recolhido, para a pendência não sumir.
4. **Ação principal primeiro.** Nos cabeçalhos de Acessos e Serviços a ordem passa a ser: "Dar acesso" /
   "Adicionar serviço" (principal), depois "Atribuir perfil" e "Cadastrar em lote" (secundárias). Vale
   para qualquer cabeçalho novo com principal e secundárias.
5. **Exclusão já sabidamente impossível.** As verificações de `excluirArea` e `excluirServico` viram
   funções de consulta (`impedimentoParaExcluirArea`, `impedimentoParaExcluirServico`) que devolvem o texto
   do motivo ou nada; a própria exclusão usa as mesmas funções, para tela e servidor nunca divergirem.
   Impedimentos de área: serviços ativos nela e perfis de acesso de escopo área. De serviço: perfis de
   acesso de escopo serviço e pessoas vinculadas. A página lê as tabelas que já lê, mais `Atribuicoes` e
   `VinculosServico` na de Serviços.
6. **Testes:** (a) a navegação agrupa pelas quatro seções, com 6 itens ou mais, e fica plana com 5 ou menos
   (perfil só com Acessos e Feriados, por exemplo); (b) cada item continua só para quem tem a permissão;
   (c) `grupoAberto` com a chave da Administração; (d) os impedimentos devolvem o mesmo texto que a exclusão
   lança, para área e serviço, com e sem vínculo; (e) excluir com vínculo continua recusado no servidor.

### Telas
**Menu lateral (todas as telas).** Quem usa: quem administra, e quer chegar à tela certa. Caminho: o
grupo da tela atual já vem aberto; outra tela são 2 cliques (abrir o grupo, escolher). Componentes:
mesma lista recolhível de `casca.tsx` usada nos apps, com título do grupo como botão (`aria-expanded`),
sem componente novo. Menu recolhido (só ícones): mostra os itens soltos, sem títulos, como hoje. Celular
(gaveta): igual ao computador. Teclado: Tab percorre títulos e itens; Enter/Espaço abre e fecha.

**Cabeçalhos de Acessos e Serviços.** Primeira dobra: título, descrição e, à direita, a ação principal
("Dar acesso", "Adicionar serviço") como primeiro botão, seguida das secundárias discretas. Em celular, os
botões quebram de linha mantendo essa ordem. A ordem do teclado acompanha a visual.

**Excluir em Áreas e Serviços.** Quem usa: quem organiza a estrutura. O ícone de lixeira de uma linha
com vínculo aparece apagado (tom suave, sem vermelho no passar do mouse) e a dica diz o motivo curto
("Tem 3 serviços; mude antes de excluir"). Ele **continua clicável**, para funcionar no celular e no
teclado: abre uma janela com o título "Não dá para excluir “<nome>” agora", o motivo completo (o mesmo
texto de hoje) e **um só botão, "Entendi"**; o botão vermelho "Excluir …" não existe nesse caso. Para
quem não tem vínculo nada muda. Estados: sem vínculo = confirmação como hoje; com vínculo = janela de
aviso; gravando e erro, como hoje (`BotaoEnviar`, `?erro=`). Componente: `FormularioConfirmado` ganha a
propriedade opcional `bloqueio` (texto do motivo); quando presente, troca a ação por "Entendi" e apaga o
ícone. Como o motivo não é só cor, vem em texto na dica e na janela.

**Sugestões de melhoria (a Diretoria decide):**
- Na janela de aviso de uma área, um link "Ver serviços desta área" (e, no serviço, "Ver acessos") levando à
  tela onde se resolve. Custo: um link e um filtro por endereço por tela.
- Cargos, Modelos de etapas e Vagas e candidatos usam o mesmo ícone de pessoas no menu; ícones distintos
  ajudam no menu recolhido.
- Ajuda: passo a passo "Excluir uma área ou um serviço com vínculo" (obrigatório na entrega).

### Fica de fora
Mudar quem vê cada item; mudar as regras de exclusão; menu "Administração" recolhível como um todo; mudar
a seção "Apps"; telas de outros apps (Orçamento, Requisições etc.), que têm exclusões próprias.

### Frentes
`telas` (menu, cabeçalhos, janela de aviso, Ajuda) e `regras e dados` (funções de impedimento e testes).
Sem `infraestrutura`.

### Entregas
Uma só, conferível na prévia.

### Critérios de pronto (na prévia)
- Como Diretoria: Administração mostra 4 grupos; só o da tela atual vem aberto; abrir e fechar fica
  lembrado ao recarregar.
- Em Acessos e Serviços, "Dar acesso" e "Adicionar serviço" são os primeiros botões.
- Em Áreas, a lixeira de uma área com serviços aparece apagada e abre a janela "Não dá para excluir", só
  com "Entendi"; de uma área sem serviços, abre a confirmação de sempre.
- Idem em Serviços com perfil de acesso ou pessoa vinculada.
- Perfil com poucos itens de Administração vê a lista simples.
- Na janela "Não dá para excluir", o link "Ver serviços desta área" (área) ou "Ver acessos" (serviço) leva à
  tela já filtrada.
- Cargos, Modelos de etapas e Vagas e candidatos têm ícones diferentes no menu recolhido.
- Ajuda atualizada; `npm run verificar` e `npm run build` verdes.

### Decisões tomadas sozinho (e o custo se estiverem erradas)
- **Os quatro grupos e seus nomes.** Se a Diretoria preferir outro agrupamento, é trocar a lista de seções
  em `navegacao.ts`; custo baixo.
- **Limite de 5 itens para agrupar.** Se quiser sempre agrupado, remove-se a regra 2; custo baixo.
- **Janela de aviso em vez de botão desativado de vez.** Botão desativado não recebe foco nem dica no
  celular e esconderia o motivo. Se a Diretoria preferir desativado, perde-se a explicação no celular.
- **Principal à esquerda das secundárias** (e não só destacada pela cor). Se o costume da casa for o
  principal à direita, desfaz-se a ordem; custo baixo.
- **Sem critério de sucesso medido:** a proposta deixou "a confirmar"; uso o da seção acima (cliques e
  tentativas de exclusão recusadas). Não há medição automática.

### Decisões da Diretoria na conferência (18/12/2026)
1. **Grupos do menu:** os quatro grupos e seus nomes ficam como propostos (regra 1).
2. **Quando agrupar:** mantido o limite de 5 itens; com 5 ou menos, lista simples (regra 2).
3. **Exclusão impossível:** janela de aviso com "Entendi", não botão desativado (Telas).
4. **Ação principal:** à esquerda das secundárias (regra 4).
5. **Link para resolver o vínculo:** entra nesta entrega. Na janela de aviso, "Ver serviços desta área"
   (área) e "Ver acessos" (serviço) levam à tela filtrada pelo endereço.
6. **Ícones distintos:** entram nesta entrega. Cargos, Modelos de etapas e Vagas e candidatos deixam de
   usar o mesmo ícone de pessoas no menu.

## Erros das ações de Administração visíveis dentro da janela (proposta #381)

### Objetivo e para quem

Quem administra o Elo (Acessos, Áreas, Serviços, Cargos, Modelos de etapas, Vagas, Feriados, Encarregado de dados) precisa
saber, na hora, por que uma ação foi recusada (nome repetido, área com serviço vinculado, versão desatualizada) e não
perder o que digitou.

### O que a conferência do código mostrou (diferente da proposta)

A proposta diz que as 8 telas "nunca leem o `erro`". Na leitura do código, o `executar()` de
`src/app/(elo)/admin/acoes.ts` redireciona para `?erro=<mensagem>` e o layout `(elo)` já traz o `Notificacao`
(`src/ui/notificacao.tsx`), que lê `?erro=` em qualquer página e mostra o aviso "Não foi possível concluir" no topo do
conteúdo, sem sumir sozinho. Ou seja, a mensagem **deve** aparecer; o Desenvolvedor confirma isso na prévia antes de
mexer. Se aparecer, o problema real é outro, e é ele que esta entrega resolve:

1. A janela de confirmação ou de cadastro **fecha** e a recarga da página joga a pessoa para o topo; o aviso fica fora da
   janela e longe do botão que ela apertou.
2. Nos formulários de cadastro e edição, **o que foi digitado se perde** quando há erro (a página recarrega).
3. O aviso é genérico e só some quando a pessoa sai da página; o endereço fica com `?erro=` (recarregar repete o aviso).

Se o aviso do topo **não** aparecer em alguma das 8 telas, isso é defeito da própria tela e entra na mesma entrega.

### Regras (cada uma com teste)

1. Toda ação de Administração que termina em `ErroValidacao`, `ErroConflito` ou `ErroPermissao` devolve o erro **ao
   formulário que a enviou**, sem redirecionar; o formulário e a janela continuam abertos, com os campos como a pessoa
   deixou, e a mensagem aparece dentro da janela, acima do botão de envio (`Aviso tipo="erro"`).
2. Em caso de sucesso nada muda: redireciona com `?ok=` e a confirmação some sozinha.
3. Qualquer outro erro (falha inesperada) continua subindo como hoje (página de erro); nunca vira mensagem com detalhe técnico.
4. Ação de confirmação sem campos (excluir, desativar, retirar perfil): o erro aparece **dentro da própria janela de
   confirmação**, que continua aberta, com o botão "Fechar".
5. Defesa em profundidade: o aviso do topo (`Notificacao`) continua valendo para qualquer ação que ainda redirecione com
   `?erro=` (outros apps); esta entrega não o remove.
6. Nenhuma regra de negócio muda; só a forma de devolver o erro. Quem vê e quem altera continua igual (`core.organizacao.gerenciar` e as permissões já usadas).

### Telas

- **Quem usa:** administrador. **Caminho mais curto:** o mesmo de hoje (abrir a janela, preencher, enviar); em caso de
  erro, 0 cliques extras: corrige o campo e envia de novo.
- **Primeira dobra:** a janela aberta mostra o erro logo abaixo do título do formulário, antes dos campos? Não: fica
  acima do botão de envio, e a janela rola até ele (`role="alert"` já anuncia para leitor de tela).
- **Componentes de `src/ui/`:** `Aviso`, `JanelaFormulario`, `FormularioConfirmado`, `BotaoEnviar`, `Campo`. Falta uma
  peça: um formulário com estado de erro compartilhado (`useActionState`), usado pelas 8 telas. É um componente novo em
  `src/ui/` (mudança no Núcleo; a Diretoria aprova ao aprovar este PR). `JanelaFormulario` e `FormularioConfirmado`
  passam a aceitar uma ação que devolve `{ erro?: string }`.
- **Estados:** gravando (botão "Cadastrando…"/"Salvando…" já existentes); erro (mensagem da regra, ex.: "Já existe uma
  área com esse nome."); gravou (janela fecha, confirmação no topo); sem permissão (mensagem do `ErroPermissao` na janela).
- **Formulário:** campos, rótulos e dicas como estão; só some a perda do que foi digitado.
- **Celular e teclado:** o foco vai para o aviso de erro ao aparecer; a ordem de tabulação continua campos → enviar → fechar.
- **Sugestão de experiência:** padronizar os textos de erro das regras (frase completa, diz o que fazer) numa revisão
  das mensagens de `gestao.ts`; fora desta entrega.

### Fica de fora

Mudar mensagens das regras, outros apps (a mesma troca pode ser feita neles depois), a página "Conexão com o banco" e
"Atualização do Elo".

### Frentes

`telas` (componente de formulário com erro, janelas) e `regras e dados` (as ações passam a devolver o erro em vez de
redirecionar; testes de cada ação recusada).

### Entregas

Uma só entrega: componente + as 8 telas. Se passar de ~25 arquivos, dividir em Acessos/Áreas/Serviços e as demais.

### Critérios de pronto (na prévia)

Em cada tela: cadastrar com nome repetido, excluir área/serviço com vínculo e salvar uma edição desatualizada mostram a
mensagem **dentro da janela**, com o texto digitado preservado; o sucesso continua mostrando a confirmação no topo.
`npm run verificar` e `npm run build` verdes.

### Decisões tomadas sozinho (e o custo se estiverem erradas)

- Manter o `Notificacao` do topo como segunda camada: custo baixo; se a Diretoria preferir só a janela, é remover uma linha depois.
- Não abrir ADR: é padrão de tela, não decisão de arquitetura. Se errado, vira ADR depois sem retrabalho de código.
- Não perguntar à Diretoria antes: a proposta já indica a preferência pelo padrão da tela de Pessoas (`useActionState`).

### Decisões da Diretoria na conferência (18/12/2026)

1. **Erro dentro da janela, com o texto digitado preservado** (regras 1 a 4), como especificado.
2. **Aprovado o componente novo em `src/ui/`** (formulário com estado de erro compartilhado) e a mudança em `JanelaFormulario`
   e `FormularioConfirmado`.
3. O aviso do topo (`Notificacao`) continua como segunda camada (regra 5); levar a mesma solução aos outros apps fica para depois.
