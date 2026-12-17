# ADR-046 · Repositório privado de novo

- Situação: substituída pela ADR-050 (repositório público de novo, 17/12/2026)
- Data: 2026-12-10
- Substitui: ADR-032 (repositório público)
- Relaciona-se com: ADR-017 (comercialização), ADR-031 (capacidade da esteira)

## Contexto

O repositório ficou público de 17/11 a 10/12/2026 (ADR-032) para o GitHub Actions não consumir a
cota de minutos. Em 10/12/2026 a Diretoria decidiu voltar a privado, por três motivos juntos:
proteger o código e o histórico (comercialização, ADR-017), manter privadas as issues e discussões, e
não expor o registro das rodadas do Desenvolvedor (PR #355).

Consumo estimado de 01 a 10/12/2026 (execuções registradas, `consumo.mjs`): cerca de 2.300 minutos
em 542 execuções, com 19 entregas no período (mutirão da migração para o banco): Verificar ~990
(média de 15 min por execução), Desenvolvedor ~770, Fluxo ~135, Publicar (prévias) ~130, Fila ~90.
No privado, a cota é de 2.000 minutos por mês, com gasto da organização em US$ 0.

## Decisão

1. O repositório é privado. Quem troca a visibilidade é a Diretoria, nas configurações do GitHub.
2. Gasto do GitHub continua em US$ 0 (opção escolhida pela Diretoria): a esteira economiza minutos
   e a trava da ADR-031 volta a valer (aviso aos 70%, pausa das entregas novas aos 85%), com o
   consumo no raio-x do DevOps.
3. Primeira economia: na `main`, o Verificar não repete o que já passou no PR quando o conteúdo é
   o mesmo (mesma árvore do último commit do PR, verificado com sucesso). Estimativa: ~18% dos
   minutos de dezembro. PR e push só de documentos já não rodam Verificar nem prévia (11/11/2026).

## Consequências

- Com o ritmo de dezembro, a cota dura cerca de 2 semanas; com a economia, estimamos de 20 a 22
  entregas por mês. Números estimados: o DevOps confere com o consumo real e propõe novos cortes.
- O que ficou público de 17/11 a 10/12 pode ter sido copiado; voltar a privado protege daqui para
  frente.
- Os cuidados da ADR-032 (gatilhos só da Diretoria ou da automação, PR de fork sem Secrets)
  continuam: não custam nada e protegem se o repositório voltar a ser público.
