# Andamento · Limpeza interna do armazenamento (#343)

- [x] Parte 1: testes do Núcleo em PGlite (`planilhasDeTeste` e `armazenamentoDeTeste` abrem um PGlite migrado; um por arquivo, esvaziado entre os testes).
- [x] Parte 2: testes da plataforma em PGlite.
- [x] Parte 3: testes dos módulos em PGlite (apoios de teste dos módulos sem híbrido nem memória).
- [x] Parte 4: retiradas `ArmazenamentoMemoria`, `ArmazenamentoHibrido`, `garantirAbas` e `listarAbas`; `prepararEstrutura` só faz a configuração inicial. `ErroEstruturaAusente` **fica**: o banco ainda o lança (tabela inexistente) e a sessão, o login e as telas dependem dele. (`tabela.ts` muda de pasta na parte 5.)
- [ ] Parte 5: troca dos nomes da época das planilhas (entra, por último, como manda a especificação do PR #344).

Nota do DevOps (09/12, madrugada): as três chamadas do Desenvolvedor em 08/12 (22h50, 23h34 e
01h49) terminaram sem PR, sem comentário e sem nenhum commit novo — só o plano antigo
`2026-12-08-banco-entrega-12.md`, de uma numeração de partes diferente da especificação aprovada,
estava disponível, o que pode ter confundido a retomada. Criei este plano, alinhado às 5 partes do
PR #344, e marquei o antigo como superado.
