# Especificação · Perfis de acesso editáveis (issue #375)

Especificada em 15 de dezembro de 2026 · Decisão de arquitetura: ADR-049 · App: Núcleo (plataforma, acesso)

## Objetivo e para quem

Hoje só dá para dar a alguém um perfil já pronto, definido no código. Esta entrega traz a tela
**Administração › Perfis de acesso**, onde quem administra acessos **cria um perfil novo** (nome e
permissões) e **edita as permissões de qualquer perfil**, fixo ou novo, no mesmo lugar. Nos cadastros do
Núcleo (Pessoas, Serviços, Acessos, Áreas, Unidades) a permissão passa a ter três níveis: **ler, escrever e excluir**.

Como a Diretoria confere: cria "Recepção" (só lê Pessoas e Serviços), atribui a alguém em Acessos e vê que a pessoa
só enxerga isso.

## Decisões da Diretoria (issue #375)

1. A tela cria e edita. 2. O padrão ler/escrever/excluir vale só para os cadastros do Núcleo; as permissões
dos módulos não mudam. 3. "Excluir" nunca apaga: é encerrar e reativar (regra 6). 4. Os perfis fixos entram no
novo padrão e são editáveis na mesma tela.

## Usuários e permissões

| Quem | O que pode | Permissão |
| --- | --- | --- |
| Administrador da plataforma | Ver, criar e editar perfis | `core.perfis.gerenciar` (nova; só ele recebe por padrão) |
| Demais perfis | Não veem o item de menu; pelo endereço recebem "Você não tem permissão para esta ação." | — |

Permissões novas do Núcleo (global ou por escopo, como as de hoje): `core.{pessoas,servicos,acessos,areas,unidades}.{ler,escrever,excluir}`.
O que cada nível libera:

| Cadastro | Ler | Escrever | Excluir (encerrar e reativar) |
| --- | --- | --- | --- |
| Pessoas | Ver pessoas (regras de escopo de `podeVerPessoa` seguem iguais) | Cadastrar, corrigir, importar, acrescentar papel | Encerrar papel |
| Serviços | Ver a lista e a ficha | Cadastrar, editar, importar | Encerrar e reativar |
| Acessos | Ver usuários e atribuições | Cadastrar usuário, importar, atribuir perfil | Desativar usuário, encerrar atribuição |
| Áreas | Ver | Cadastrar e editar | Encerrar e reativar |
| Unidades | Ver | Cadastrar e editar | Encerrar e reativar |

Vínculos com serviço seguem em `core.vinculos.editar` (depende do escopo do serviço); aparece como linha própria
da tela, em "Pessoas".

## Entidades

Sem tabela nova (ADR-049). `Perfis` (`codigo`, `nome`, `descricao`) e `PerfilPermissoes` (`perfil`, `permissao`)
já existem. Nenhum dado pessoal; sem `sigilo`.

- Código de perfil novo: gerado do nome (sem acento, minúsculo, `_`), único; **não muda** depois, mesmo se o nome mudar.
- Perfil fixo = código em `PERFIS_INICIAIS` (e os que os módulos declaram). Não se encerra nem se renomeia o código.
- Permissão tirada de um perfil: linha `PerfilPermissoes` encerrada (`ativo = FALSE`); recolocar reativa a mesma linha.
- Perfil novo pode ser **encerrado** (`ativo = FALSE`) se **ninguém** o usa em atribuição vigente; reativar é permitido.

## Migração das permissões atuais (sem quebrar ninguém)

Etapa dentro da "Aplicar atualização", repetível e sem efeito se já feita. Cada perfil que tem a permissão antiga ganha as novas e a antiga
é encerrada (exceto `organizacao.gerenciar`, que fica):

| Antiga | Passa a ter |
| --- | --- |
| `core.pessoas.ver` | `core.pessoas.ler` |
| `core.pessoas.editar` | `core.pessoas.escrever` e `core.pessoas.excluir` (hoje quem edita também encerra papel) |
| `core.organizacao.gerenciar` | `servicos`, `areas` e `unidades` com `ler`, `escrever` e `excluir` (e mantém a antiga) |
| `core.acessos.gerenciar` | `core.acessos.ler`, `.escrever` e `.excluir`, e `core.perfis.gerenciar` só para `administrador_plataforma` |

Quem tinha acesso continua com o mesmo acesso. `PERMISSOES_INICIAIS` passa a usar os nomes novos.

## Regras de negócio (com teste)

1. Só quem tem `core.perfis.gerenciar` global lista, cria, edita ou encerra perfis.
2. Criar perfil: nome obrigatório (2 a 60 caracteres), único sem diferenciar maiúsculas e acentos; descrição opcional.
3. Perfil novo nasce sem nenhuma permissão e **só pode ser salvo com ao menos uma** permissão marcada.
4. Níveis encadeados: marcar "excluir" marca "escrever" e "ler"; marcar "escrever" marca "ler"; desmarcar "ler" desmarca os de cima. O servidor recusa combinação inválida.
5. Ninguém concede a perfil uma permissão que não tem em escopo global (trava de escalada), nem para perfil que ele mesmo usa.
6. As permissões `core.acessos.*` e `core.perfis.gerenciar` de `administrador_plataforma` não podem ser retiradas.
7. Editar usa a versão lida; se outra pessoa salvou antes, mostra o aviso padrão de conflito e não grava.
8. Cada criação, mudança de nome/descrição, permissão marcada ou retirada e encerramento grava auditoria (`acao: 'criacao'`/`'alteracao'`, entidade `Perfis` ou `PerfilPermissoes`, só colunas, nunca valores).
9. A mudança vale na próxima ação de quem usa o perfil, sem precisar sair.
10. Pessoas, Serviços, Acessos, Áreas e Unidades checam os níveis novos (tabela acima); testes mostram que cada perfil fixo faz o mesmo que antes da migração e que "Recepção" só lê.
11. "Aplicar atualização" nunca devolve permissão retirada pela tela e não duplica a migração.
12. Perfil fixo não é encerrado nem tem o código mudado; só nome, descrição e permissões.
13. A tela de Acessos lista perfis novos e fixos (a lista já sai da aba `Perfis`).

## Telas

**Perfis de acesso** (`/admin/perfis`, menu Administração, ao lado de Acessos). Quem usa: administrador de acessos que quer
dar a alguém só o que precisa. Caminho mais curto para criar: **Novo perfil** → nome → marcar → **Salvar perfil** (3 passos).

- **Primeira dobra**: lista de perfis (nome, descrição curta, `Etiqueta` "Fixo" ou "Criado por você", quantas pessoas usam) e o botão **Novo perfil**. Clicar numa linha abre o editor.
- **Editor** (página própria, não janela, por ser longo): topo com nome e descrição (`Campo`); abaixo a **grade de cadastros** com uma linha por cadastro (Pessoas, Serviços, Acessos, Áreas, Unidades) e três caixas: **Ver**, **Cadastrar e editar**, **Encerrar e reativar**. Cada linha tem uma dica em uma frase do que o nível libera; "Encerrar" explica "nada é apagado de verdade". Linha extra "Vincular pessoas a serviços" em Pessoas. Seção "Administração de perfis" com a caixa **Criar e editar perfis**.
- **Outras permissões** (apps e demais): seção recolhida, **só consulta**, com aviso "A edição dos apps ainda não está aqui".
- Ação principal: **Salvar perfil** (`BotaoEnviar`). Secundária: **Cancelar**, volta sem salvar.
- **Componentes de `src/ui/`**: `CabecalhoPagina`, `Secao`, `TabelaDados` ou lista simples, `Etiqueta`, `Campo`, `BotaoEnviar`, `FormularioConfirmado`, `Aviso`, `EstadoVazio`, `Notificacao`, `Excluidos`. Não precisa peça nova.
- **Estados**: sem perfis criados por você — `EstadoVazio` "Você ainda não criou perfis. Os perfis fixos podem ser ajustados abaixo." com **Novo perfil**; gravando — botão mostra "Salvando…"; gravou — `?ok=` "Perfil salvo."; erro — o que corrigir, com o que a pessoa digitou mantido; sem permissão — a frase padrão; conflito de versão — "Outra pessoa alterou este perfil. Recarregue e refaça a mudança.".
- **Formulário**: nome obrigatório; descrição opcional; se der erro, nome, descrição e caixas ficam como estavam.
- **Ação sem volta**: tirar permissão de um perfil em uso mostra a confirmação "Isto vale já para N pessoas que usam este perfil" antes de salvar. Encerrar perfil explica que não pode haver quem o use e que pode ser reativado.
- **Celular e teclado**: a grade vira uma lista por cadastro (um cartão por cadastro, três caixas empilhadas); ordem de Tab: nome, descrição, linhas de cima para baixo, Salvar.
- **Sem gráficos.**
- **Ajuda**: atualizar a Ajuda (Suporte › Ajuda) com o passo a passo e filtrar pelo perfil.

**Atribuição em Acessos**: sem mudança, só passa a listar os perfis novos.

### Sugestões de melhoria (para a Diretoria decidir)

- Botão **Duplicar perfil** para criar a partir de um existente (Recepção a partir de Leitura).
- Mostrar "o que esta pessoa pode fazer" na linha do usuário em Acessos, a partir dos perfis dela.
- Lista "quem usa este perfil" no editor.

## Decisões tomadas sozinho (custo se estiverem erradas)

1. **Acessos também tem os três níveis**, e editar perfis é uma permissão à parte (`core.perfis.gerenciar`). Se a Diretoria preferir juntar tudo numa só, é só mudar a tela e a migração.
2. **Trava de escalada** e travas do Administrador (regras 5 e 6): custa um pouco de rigidez; sem elas, alguém poderia se dar poder total ou perder o acesso de gerir perfis.
3. **Pessoas, "excluir" = encerrar papel**, porque hoje não existe "desativar pessoa"; criar isso é entrega à parte.
4. **Unidades**: ainda não existe tela de cadastro de unidades; as caixas "escrever" e "excluir" ficam gravadas e valem quando essa tela existir. Custo: parecem sem efeito por enquanto; a tela explica.
5. **Permissões dos módulos só em consulta** (a Diretoria disse que não mudam); custa que um perfil novo não dá acesso a apps ainda.
6. **Migração preserva o acesso exato**; custo: quem tinha `pessoas.editar` ganha também `pessoas.excluir`.
7. **Perfil novo só encerra se ninguém usa**.

## Fica de fora

Editar permissões dos módulos pela tela; tela de Unidades; desativar pessoa; histórico visual de mudanças de perfil (a auditoria grava); duplicar perfil.

## Frentes

- `regras e dados`: níveis novos no `Autorizador` e nos casos de uso de Pessoas, Serviços, Áreas e Acessos; casos de uso de perfis (criar, editar, encerrar); migração das permissões; `PERMISSOES_INICIAIS`; auditoria; testes de quem vê e quem altera.
- `telas`: página Perfis de acesso, item de menu, Ajuda.

## Entregas

Uma só (conferível na prévia), nesta ordem de construção: 1) níveis novos e migração, com testes de que nada mudou; 2) casos de uso de perfis; 3) tela.

## Critérios de pronto (prévia)

1. Em Administração › Perfis de acesso aparecem os perfis fixos e o botão **Novo perfil**.
2. Crio "Recepção" com **Ver** em Pessoas e Serviços, atribuo a alguém em Acessos e, com essa conta, só vejo isso (sem botões de cadastrar).
3. Marcar "Encerrar e reativar" marca também "Ver" e "Cadastrar e editar"; desmarcar "Ver" desmarca os outros.
4. Mudo uma permissão de "Coordenação de serviço" e o efeito vale sem sair do sistema.
5. Tento tirar "Criar e editar perfis" do Administrador e o Elo recusa.
6. Perfil sem nenhuma permissão não salva; o texto digitado fica.
7. Quem não é administrador não vê o item no menu.
