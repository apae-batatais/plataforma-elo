# Especificação — Endereço único de acesso ao Elo (proposta #424)

Decisão de arquitetura: **ADR-052**. Este documento **substitui** as regras 1 e 2 da seção "Regras (com teste)" de
`docs/especificacao-rede.md` (descoberta da instituição pelo endereço e login só com o domínio do endereço) e o passo 2 do
"Passo a passo para uma instituição nova" (DNS e Netlify). O resto de `especificacao-rede.md` continua valendo.

## Objetivo e para quem
Toda instituição entra pelo **mesmo endereço**; o Elo descobre a(s) instituição(ões) da pessoa **depois do login**, por um
registro central na Rede. Adesão de instituição nova deixa de depender de DNS, Netlify ou domínio no login do Google.
Para quem usa: qualquer pessoa que entra no Elo (colaboradores), a Administração da plataforma de cada instituição (dá os
acessos) e a Administração da rede (cadastra a instituição). Candidatos do Talentos mudam só o endereço público das vagas.

## Decisões da Diretoria (proposta #424)
1. A descoberta deixa de ser pelo endereço: passa a existir um registro central, na Rede, ligando e-mail à(s) instituição(ões).
2. Mais de uma instituição por e-mail: tela de escolha depois do login; uma só, entra direto.
3. Quem tem mais de uma troca de instituição dentro do Elo, sem sair.
4. Substituição, não convivência (só há uma instituição real hoje).
5. Fica para a especificação: quem cadastra, destino do cadastro de "Endereços de acesso", divisão em entregas (abaixo).

## Usuários e permissões
| Quem | O que pode |
| --- | --- |
| Qualquer pessoa | Abrir a entrada, fazer login com o Google, escolher a instituição entre as que o registro lista para o e-mail dela |
| Pessoa com mais de uma instituição | Trocar de instituição pelo menu da pessoa |
| Administração da plataforma (da instituição) | Concede e encerra acessos da **própria** instituição (tela Acessos, já existente); o Elo reflete isso no registro central sozinho |
| Administração da rede | Liga ou desliga "Entrada pelo domínio de e-mail" no cadastro da instituição; **não vê** a lista de e-mails do registro, só contagens (regra 4 da Rede: não vê pessoas) |

Quem cadastra, dentro de cada instituição: a **Administração da plataforma**, no mesmo passo em que dá o acesso (decisão
tomada sozinho; não há tela nem etapa nova).

## Entidades
- **`rede.acessos`** (nova, `definirTabela` em `src/nucleo/rede/tabelas.ts`, migração `0003` da rede; só inclusão e
  encerramento): `email` (`pessoal`), `instituicao` (código), `origem` (`cadastro`), colunas de controle da casa
  (`ativo`, versão, autor). Um e-mail pode ter várias linhas (uma por instituição); índice único em
  (`email`, `instituicao`) para as ativas.
- **`rede.instituicoes`**: coluna nova `entrada_por_dominio` (booleana, padrão verdadeiro, preserva o comportamento atual).
  A coluna `enderecos` deixa de ser lida e gravada (não é apagada).
- **Variável** `ENDERECO_DO_ELO` (da Operadora, uma só). Substitui, na prática, os `enderecos` de cada instituição.
- Sessão: o campo `inst` já existe; passa a ser obrigatório para valer em produção. Sessão sem `inst` não vale.
- **Auditoria** (rede e instituição): colunas alteradas, nunca valores; ação `entrada` ao entrar e ao trocar, com a
  instituição escolhida em `detalhes`.

## Regras de negócio (todas com teste, inclusive quem vê e quem altera)
1. A instituição da requisição é a da **sessão**; o endereço (host) não influencia mais nenhuma decisão de instituição.
2. Instituições possíveis de um e-mail = ativas em que (a) a opção "Entrada pelo domínio" está ligada e o domínio do e-mail
   é o da instituição **e** o `hd` do Google bate, **ou** (b) existe linha ativa em `rede.acessos`.
3. Para cada possível, o Elo confere na instituição que o e-mail tem usuário ativo (ou é administrador inicial). Só as que
   passam aparecem. Instituição suspensa ou em preparação não aparece, com o mesmo aviso de hoje se for a única.
4. Nenhuma possível → "Este e-mail ainda não tem acesso ao Elo. Peça à administração da sua instituição." A mensagem é igual
   para e-mail desconhecido e para e-mail sem acesso (não revela quem existe).
5. Uma possível → entra direto, sem tela de escolha. Mais de uma → tela de escolha; a escolha só vale entre as listadas
   (código vindo do formulário é conferido de novo no servidor).
6. Trocar de instituição refaz as regras 2 e 3 e emite nova sessão; se o acesso foi encerrado entre uma coisa e outra,
   a troca é recusada com mensagem clara e a sessão atual continua.
7. Conceder acesso numa instituição grava a linha em `rede.acessos` (origem `cadastro`) na mesma ação; encerrar o acesso
   encerra a linha. Falha ao gravar no registro **não** deixa o acesso pela metade: a ação avisa e pede para tentar de novo.
8. E-mail verificado pelo Google é obrigatório sempre. Conta sem `hd` (pessoal) só entra pela regra 2(b).
9. Pedido por endereço diferente de `ENDERECO_DO_ELO` recebe redirecionamento permanente ao endereço único, mantendo
   caminho e parâmetros. Sem a variável (desenvolvimento, demonstração), nada é redirecionado.
10. Telas públicas do Talentos usam `/i/<código>/talentos-vagas/...`; código desconhecido ou instituição não ativa mostra a página
    "indisponível" já existente, sem dados. Links de e-mail (confirmação, redefinição) são gerados com esse caminho.
11. A sessão de uma instituição não vale em outra, e a sessão de candidato não vale como colaborador (ADR-041, sem mudança).
12. A Administração da rede não consegue listar nem exportar `rede.acessos`; só vê contagem por instituição.
13. Tudo isso grava auditoria de colunas, nunca valores (e-mails não vão para o registro de auditoria).

## Telas
Componentes de `src/ui/` já existentes (`MarcaElo`, `BotaoEnviar`, `Aviso`, `Casca`, o menu da pessoa); nenhuma peça nova no
Núcleo de UI.

### 1. Entrada (`/entrar`)
- **Quem e o quê**: qualquer pessoa que quer entrar. Caminho mais curto: 1 clique no botão do Google (uma instituição) ou
  2 (várias: botão + escolher).
- **Primeira dobra**: o botão "Entrar com o Google" e a frase "Use a conta de e-mail que a sua instituição cadastrou no
  Elo." A entrada **não mostra nome de instituição** (ainda não se sabe qual); o texto de boas-vindas fica genérico, sem
  nome próprio (regra "sem nomes próprios nas telas").
- **Estados**: erro de confirmação do Google ("Não foi possível confirmar o login. Tente de novo.", botão tenta de novo);
  sem acesso (regra 4, com a orientação de falar com a administração); instituição suspensa/em preparação (texto atual);
  entrando ("Entrando…", botão desativado).
- **Teclado/celular**: uma coluna, botão do Google em largura total no celular; foco inicial no botão.
- **Demonstração**: mantém os perfis fictícios; ver "Demonstração".

### 2. Escolha da instituição (`/entrar/instituicao`, só depois do login, só se houver mais de uma)
- **Primeira dobra**: título "Em qual instituição você quer entrar?", lista de cartões (nome da instituição + "Entrar"),
  ordenada por nome; ação principal: o cartão. Sem ação para "voltar" além de "Sair" discreto.
- **Estados**: erro ao entrar ("Não foi possível abrir esta instituição agora. Tente de novo."); acesso encerrado entre a
  lista e o clique (mensagem da regra 6). Sem permissão (sessão sem login): redireciona para `/entrar`.
- O Elo **lembra a última escolhida** só para destacá-la como primeiro cartão (cookie sem dado pessoal: o código). Sugestão
  de usabilidade, barata; se errada, só muda a ordem.

### 3. Troca de instituição (menu da pessoa)
- Só aparece para quem tem mais de uma: item "Trocar de instituição" no menu da pessoa, mostrando a atual. Abre a mesma
  lista (cartão da atual marcado "Atual", sem ação). 1 clique para abrir + 1 para escolher, sem novo login do Google.
- Quem tem uma só **não vê** o item (não ocupa espaço no menu). Ao trocar, volta para o início da outra instituição; o que
  estava sem salvar na tela não é guardado (a confirmação avisa: "O que você não salvou nesta tela será perdido.").
  Essa confirmação é a "ação sem volta" desta entrega.

### 4. Cadastro da instituição (Rede › Instituições)
- O campo **Endereços** sai do formulário e da lista. Entra a opção "Entrada pelo domínio de e-mail", com dica: "Ligada: todo
  e-mail terminado em @<domínio> pode entrar. Desligada: só os e-mails cadastrados pela administração da instituição.".
  O campo "Domínio" continua obrigatório quando a opção está ligada.
- A lista mostra "Acessos cadastrados: n" (contagem) e "Entrada pelo domínio: sim/não".
- Na conferência, passos novos: nada de DNS; o aviso "Endereço de acesso" some.

### 5. Acessos da instituição (já existente)
- Sem campo novo. Ao salvar, vale a regra 7. Mensagem nova de falha: "Não foi possível registrar o acesso na rede. Nada foi
  salvo; tente de novo.". Dica no campo e-mail: "Pode ser de qualquer domínio (por exemplo, uma conta pessoal do Google)."

### 6. Telas públicas do Talentos
Só o endereço muda (`/i/<código>/talentos-vagas`). Páginas, textos e estados atuais ficam. Código desconhecido → "indisponível".

### Sugestões de usabilidade (não estão na proposta; a Diretoria decide)
1. Link "Abrir a vitrine de vagas" no cadastro da instituição, com o endereço público de vagas já montado (hoje a pessoa
   precisaria montar o caminho).
2. Mostrar na Ajuda um passo "Como entrar se tenho mais de uma instituição".

## Demonstração
Uma pessoa fictícia (e-mail fictício, nome sem instituição real) com acesso às duas instituições fictícias, para a Diretoria
ver a escolha e a troca na prévia. A demonstração continua escolhendo a instituição pelo cookie na entrada fictícia; o registro
fictício vive no banco em memória da rede (já existente na demonstração).

## Operação e migração (Operadora; a Diretoria só precisa saber a ordem)
1. Definir `ENDERECO_DO_ELO` na Netlify, cadastrar **essa** origem no cliente OAuth do Google e o endereço de retorno no app
   da Meta (Instagram) — uma vez, para todas as instituições.
2. Publicar. A instituição existente (Apae Batatais) continua entrando: o domínio dela já está cadastrado e a opção
   "Entrada pelo domínio" vem ligada pela migração. O endereço antigo redireciona sozinho; o DNS dele pode ser desligado
   quando a Operadora quiser.
3. O manual e a Ajuda trocam "endereço próprio de cada instituição" por "endereço único" (frente telas).

## Fica de fora
- Rotina que reconcilia o registro central com os usuários de cada instituição (roadmap).
- Troca de instituição para candidatos do Talentos (a sessão deles é de uma instituição).
- Mudar o Núcleo de UI ou capacidades; mudar o banco das instituições (só o banco da rede ganha a migração `0003`).
- Remover a coluna `enderecos` (nada é apagado).
- Cobrança/planos (ADR-048): sem mudança.

## Entregas (3, nesta ordem; títulos "(1 de 3)" etc., sem sub-issues)
1. **Talentos pelo caminho da instituição** (`/i/<código>/talentos-vagas`): descoberta do Talentos sem host; links de e-mail novos;
   o resto do Elo continua pelo endereço. Conferível: vitrine de vagas abre pelo novo caminho; código errado → indisponível.
2. **Registro central e entrada única**: migração `0003`, `rede.acessos`, `entrada_por_dominio`, login sem `hd` no botão, regras
   2 a 5 e 8, `instituicaoAtual()` pela sessão, redirecionamento (regra 9), tela de escolha, cadastro da instituição sem
   endereços, administradores iniciais de qualquer domínio gravados no registro (decisão 1 da conferência), demonstração com pessoa de duas instituições. Conferível: entrada, escolha e "sem acesso" na prévia.
3. **Troca sem sair e registro pela Administração**: item no menu, regras 6 e 7 (concede/encerra acesso grava o registro),
   contagens na Rede, atualização do manual, da Ajuda e de `docs/especificacao-rede.md`.

## Frentes
- **Regras e dados**: `rede.acessos`, migração, regras 1 a 8, 11 a 13, testes (quem vê, quem altera, e-mail sem revelar existência).
- **Telas**: entrada, escolha, menu, cadastro da instituição, Acessos, Ajuda e manual.
- **Infraestrutura**: `ENDERECO_DO_ELO`, redirecionamento, OAuth do Google, retorno da Meta, rotas `/i/<código>/talentos-vagas`.

## Critérios de pronto (na prévia de cada entrega)
- (1) A vitrine abre em `/i/<código>/talentos-vagas`; link de e-mail novo aponta para ela; o cadastro da instituição tem o link
  "Abrir a vitrine de vagas".
- (2) Entrar com perfil de uma instituição vai direto; com a pessoa das duas, aparece a escolha; "sem acesso" não revela nada;
  o cadastro da instituição não tem mais "Endereços"; administrador inicial com conta pessoal do Google entra numa
  instituição com "Entrada pelo domínio" desligada.
- (3) A pessoa das duas troca de instituição pelo menu sem novo login; quem tem uma não vê o item; conceder acesso numa
  instituição faz o e-mail aparecer na escolha; a Ajuda tem o passo "Como entrar se tenho mais de uma instituição".
- Em todas: `npm run verificar` e `npm run build` verdes.

## Decisões da Diretoria na conferência (19/12/2026)
1. **Administradores iniciais no registro central.** No cadastro da instituição, os administradores iniciais podem ter
   e-mail de qualquer domínio (inclusive conta pessoal do Google); ao salvar o cadastro, o Elo grava esses e-mails em
   `rede.acessos` (origem `administrador inicial`) e encerra a linha de quem for retirado. O "Domínio" só é obrigatório
   com "Entrada pelo domínio" ligada. Entra na entrega 2. Sem isso, instituição sem domínio não teria como o primeiro
   administrador entrar.
2. **Instituição sem Google Workspace fica para proposta separada.** A pasta no Drive compartilhado (obrigatória no
   cadastro) e o e-mail de envio (ADR-027, precisa ser do domínio) continuam como hoje nesta especificação; a nova proposta
   trata deles (#427, registrada no roadmap).
3. **Sugestões de usabilidade incluídas:** link "Abrir a vitrine de vagas" no cadastro da instituição (entrega 1) e passo
   "Como entrar se tenho mais de uma instituição" na Ajuda (entrega 3).
4. **Quem grava o registro = Administração da plataforma**, ao conceder ou encerrar o acesso na tela Acessos (decisão
   tomada sozinho nº 1 confirmada).

## Decisões tomadas sozinho (custo se estiverem erradas)
1. **Quem cadastra = Administração da plataforma, no passo de dar o acesso.** Se a Diretoria quiser a Administração da rede
   cadastrando, é uma tela nova na Rede (custo: uma entrega).
2. **Registro só como índice; o acesso real fica na instituição.** Se quiserem o registro como fonte do perfil, muda o
   desenho de permissões (custo alto).
3. **Entrada pelo domínio ligada por padrão** (mantém o comportamento atual). Errada: ajuste de uma opção por instituição.
4. **Endereço antigo redireciona, em vez de sair do ar.** Errado: remover o redirecionamento (uma linha).
5. **Telas públicas do Talentos por `/i/<código>/talentos-vagas`**, e não por subdomínio. Trocar depois exige DNS curinga.
6. **Sessões antigas deixam de valer** (todos entram uma vez de novo).
7. **Coluna `enderecos` não é apagada** (regra de não apagar).
8. **Entrega em 3 partes sem sub-issues** (poucas; o título do PR leva "(k de m)").
