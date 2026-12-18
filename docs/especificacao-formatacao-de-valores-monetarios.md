# Especificação · Formatação de valores monetários (issue #410)

Especificada em 18 de dezembro de 2026 · App: plataforma · Sem ADR (não muda a arquitetura: usa a função
que já existe em `src/ui/formato.ts`)

## Objetivo e para quem

Todo valor em reais que a pessoa **lê** na plataforma aparece do mesmo jeito: `R$ 1.234,56` (ponto de
milhar e exatamente 2 casas decimais), em qualquer app, painel, ficha, tabela, mensagem de erro ou termo.
Hoje a maior parte já está assim, mas a mesma conta está copiada em cerca de 20 pontos do código, e alguns
cantos mostram o valor sem centavos. Para quem usa: Diretoria e coordenações que leem painéis do Orçamento,
fichas de Parcerias, Requisições e Projetos. Para quem mantém: um só lugar para mudar o padrão.

## Usuários e permissões

Nada muda. Ninguém ganha nem perde acesso a dado; muda só o texto do valor que já era visível.

## Entidades

Nenhuma. Sem aba nova, sem migração, sem coluna sensível.

## Regras de negócio (com teste)

1. **Fonte única.** `formatarValor(v, 'moeda')` (`src/ui/formato.ts`) é o único lugar que transforma número
   em "R$ …". Ele passa a fixar `minimumFractionDigits: 2` e `maximumFractionDigits: 2` (hoje depende do
   padrão do navegador para a moeda). Teste: `1234.5` → `R$ 1.234,50`; `0` → `R$ 0,00`; `1000000` →
   `R$ 1.000.000,00`; `-150.9` → `-R$ 150,90`; `0.005` e `1.005` arredondam como o `Intl` já faz.
2. **Sem exceção por "arredondado".** Os dois pontos que mostram sem centavos passam a mostrar 2 casas:
   `formatarIndicador('moeda', …)` em `src/capacidades/indicadores/molde.ts` e a função `rs` do painel
   geral do Orçamento (`src/modulos/orcamento/aplicacao/visao-geral.ts`, usada nas regras das faixas).
   Dois outros pontos que a proposta não listou têm o mesmo defeito e entram pelo mesmo motivo (a
   Diretoria disse "sem exceção"): `inteiro` em `src/modulos/orcamento/telas/resultado-plano-tabela.tsx`
   (Previsto × Realizado por plano de contas) e `inteiro` em `src/modulos/orcamento/telas/tabela-mensal.tsx`
   (tabela mês a mês da previsão, que mostra reais sem "R$" e sem centavos).
3. **Sem cópia local.** Nenhum arquivo fora de `src/ui/formato.ts` chama `toLocaleString('pt-BR', { style:
   'currency' … })` nem monta "R$ " à mão para valor que não é o modo curto. As cópias que existem hoje
   (lista completa em "Frentes") passam a chamar `formatarValor`. Quem precisa tratar "sem valor" mantém
   um pequeno invólucro que devolve "—" para `null` e chama `formatarValor` para o resto (por exemplo,
   `moeda` de `projetos/telas/rotulos.tsx`, `reais` da página de pagamentos da Rede, que divide centavos
   por 100 antes).
4. **Vale também para texto montado em regra de negócio** (mensagens de erro e termos): `ajustes.ts`,
   `previsao.ts`, `historico.ts` e `folha.ts` do Orçamento, `termos.ts` de Parcerias e `termo.ts` de
   Projetos. O texto dessas mensagens não muda, só de onde vem o valor.
5. **Campo em edição fica como está** (decisão da Diretoria): `textoInicial` de `saldos-do-mes.tsx` e de
   `informar-realizado.tsx` seguem sem ponto de milhar (`useGrouping: false`, 2 casas), porque ponto de
   milhar atrapalha a digitação. Eles não usam estilo de moeda, então a trava da regra 6 não os pega.
6. **Trava contra o desalinhamento futuro.** Um teste novo (`tests/ui/formato-de-moeda.test.ts`) varre
   `src/` e falha se achar `style: 'currency'` ou `currency: 'BRL'` fora de `src/ui/formato.ts`,
   dizendo o arquivo e a linha. Assim o padrão não se perde de novo sem ninguém perceber.
7. **Formato contábil em coluna de tabela** (decisão da Diretoria, 18/12/2026). Em **toda tabela** da
   plataforma com coluna de valor em reais (incluindo linha de total), a célula mostra o "R$" encostado
   à esquerda e o número encostado à direita, com 2 casas: `R$      1.234,56`. Negativo usa **sinal de
   menos** e fica em vermelho (`text-erro`): `R$      -1.234,56`; nunca parênteses. Vale para o componente
   de tabela (`src/ui/tabela-dados.tsx`, colunas `moeda`) e para as tabelas montadas à mão (por exemplo,
   a tabela mês a mês da previsão e o resultado por plano de contas; o Desenvolvedor lista as demais ao
   construir). A divisão "R$" / número sai de `src/ui/formato.ts` (por exemplo, uma função que devolve as
   duas partes, usada por um componente pequeno de célula em `src/ui/`), para não criar outra cópia da
   formatação. Fora de tabela (fichas, cartões, painéis, mensagens, termos), o valor continua corrido:
   `R$ 1.234,56`. Teste: a função das partes devolve `R$` e `1.234,56`; `-1234.56` dá `-1.234,56`;
   `0` dá `0,00`.

## Telas

Nenhuma tela nova, nenhum botão ou texto de interface muda. O que muda é o número que a pessoa lê e,
em tabela, o desenho da célula de reais (formato contábil, regra 7, com um componente pequeno de célula
em `src/ui/`). Roteiro de olhada na prévia (usar a demonstração):

- **Qualquer tabela com reais** (Orçamento, Parcerias, Requisições, Projetos, pagamentos da Rede): "R$"
  encostado à esquerda e o número à direita; negativo com sinal de menos, em vermelho.

- **Painel de indicadores** (menu Indicadores): os cartões e linhas em moeda mostram centavos
  ("R$ 14.500,00", não "R$ 14.500").
- **Painel geral do Orçamento** (Visão geral): as faixas de "Folga em dezembro" mostram centavos.
- **Orçamento › Previsão › tabela mês a mês**: os valores mostram 2 casas. A tabela fica mais larga;
  como já rola de lado em largura de celular, o comportamento não muda (teste visual na prévia).
- **Orçamento › resultado por plano de contas** (Previsto × Realizado): "R$ 1.234,56" e "de R$ 2.000,00".
- Um valor de cada app (Requisições, Parcerias, Projetos, página de pagamentos da Rede): igual ao de antes.
- **Estados** (vazio, erro, sem permissão): sem mudança. Sem valor continua "—" (ou "Sem dados" no
  painel de indicadores).
- Gráficos: sem mudança. O modo curto ("R$ 1,2 mi", "R$ 14 mil") dos eixos e rótulos compactos continua
  como está de propósito; tooltips e tabelas ao lado dos gráficos já usam o modo completo.

**Sugestão (a Diretoria decide):** na tabela mês a mês, uma coluna a mais de dígitos pesa em 12 meses. Se
ficar apertada na prévia, uma alternativa é manter 2 casas e reduzir o espaçamento, sem voltar aos inteiros.

## Fica de fora

- Números que não são dinheiro: percentuais, contagens, índices, datas, tamanho de arquivo.
- O modo curto de `formatarValor` (`curto = true`).
- Campos em edição (regra 5).
- Mudar o que o dado grava (valores continuam em reais ou centavos como hoje; só muda a exibição).
- Moeda que não seja real (não existe hoje).

## Frentes

- **telas**: `src/ui/formato.ts` (fixa as 2 casas), `src/ui/tabela-dados.tsx` (`reais`), Orçamento
  (`telas/formato.ts`, `telas/resultado-plano-tabela.tsx`, `telas/tabela-mensal.tsx`,
  `app/(elo)/orcamento/historico/page.tsx`), Requisições (`telas/cartao-conferencia.tsx`,
  `app/(elo)/requisicoes/[id]/page.tsx`), Projetos (`telas/rotulos.tsx`), Rede
  (`app/(rede)/rede/pagamentos/[codigo]/page.tsx`). Atualizar a Ajuda só se algum exemplo dela mostrar
  valor sem centavos (conferir ao construir; a busca por "R$" na Ajuda não achou nenhum hoje).
- **regras e dados**: `capacidades/indicadores/molde.ts`; Orçamento (`aplicacao/visao-geral.ts`,
  `dominio/ajustes.ts`, `dominio/previsao.ts`, `dominio/historico.ts`, `dominio/folha.ts`); Parcerias
  (`dominio/termos.ts`, exporta `dinheiro`, usada em `aplicacao/parcerias.ts`); Projetos
  (`aplicacao/termo.ts`). Testes existentes que esperam texto sem centavos são atualizados (por exemplo,
  `tests/capacidades/indicadores.test.ts`, `painel-geral.test.ts`, `resultado-plano.test.ts`), e o teste
  novo da regra 6 entra em `tests/ui/`.
- **infraestrutura**: nenhuma.

**Mexe em mais de um módulo e em Núcleo/capacidades**, o que a regra 2 do `CLAUDE.md` só permite com
pedido explícito: a proposta da Diretoria pede exatamente isso (consolidar tudo em `formatarValor`).
Fronteiras: módulos e capacidades já podem importar `@/ui/formato` (a regra `ui-e-generica` só proíbe
o contrário), então `npm run fronteiras` não muda.

## Entregas

Uma entrega só. É uma troca mecânica em cerca de 20 arquivos, mas com texto de teste para atualizar; dividir
em dois PRs deixaria o padrão pela metade na prévia. Se o Desenvolvedor achar o PR grande demais para a
Diretoria conferir, pode dividir em "(1 de 2) painéis e indicadores" e "(2 de 2) o restante + trava".

## Critérios de pronto

- `npm run verificar` e `npm run build` verdes; o teste novo da regra 6 passa e falha de propósito se
  alguém colocar `currency: 'BRL'` fora de `src/ui/formato.ts`.
- Na prévia: toda coluna de reais em tabela está no formato contábil ("R$" à esquerda, número à direita,
  negativo com sinal de menos em vermelho).
- Na prévia: o painel de indicadores e o painel geral do Orçamento mostram centavos; a tabela mês a mês
  e o resultado por plano de contas também; nada mais mudou de lugar ou de texto.
- Nenhum módulo define função local de moeda: só chama `formatarValor` (ou um invólucro que trata "—").
- Campos de lançar saldo do mês e informar realizado continuam sem ponto de milhar enquanto se digita.

## Decisões tomadas sozinho

1. **Incluí a tabela mês a mês e o resultado por plano de contas** (regra 2), que a proposta não listou
   mas mostram reais sem centavos. Se estiver errado: a Diretoria quer essas duas telas compactas;
   custo de reverter é pequeno (2 linhas), mas a tabela mensal fica mais apertada até decidir.
2. **Fixar 2 casas dentro de `formatarValor`** em vez de confiar no padrão da moeda. Se errado: nenhum
   efeito visível hoje; só protege de mudança futura do navegador.
3. **Teste que trava `currency: 'BRL'` fora de `formatarValor`** (regra 6). Se errado: atrapalha quem
   precisar de formato especial de moeda; basta liberar o arquivo na lista do teste.
4. **Sem ADR**: não é decisão de arquitetura, só uso da função já existente.

## Decisões da Diretoria na conferência (18/12/2026)

1. **Tabela mês a mês e resultado por plano de contas entram** (decisão 1 acima aceita): passam a mostrar
   centavos, como o resto.
2. **Formato contábil em todas as tabelas** com valores em reais: "R$" à esquerda e número à direita na
   célula (regra 7). Fichas, painéis e textos seguem com o valor corrido.
3. **Negativo com sinal de menos**, em vermelho; sem parênteses.
4. A largura da tabela mês a mês (sugestão em "Telas") é conferida na prévia da entrega; se ficar
   apertada, reduz-se o espaçamento, sem voltar aos inteiros.
