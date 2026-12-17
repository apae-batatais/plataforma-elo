# ADR-050 · Repositório público de novo

- Situação: aceita
- Data: 2026-12-17
- Substitui: ADR-046 (repositório privado de novo)
- Relaciona-se com: ADR-031 (capacidade da esteira), ADR-032 (repositório público), ADR-017 (comercialização)

## Contexto

Com o repositório privado (ADR-046), a cota de 2.000 minutos do GitHub Actions estourou em dezembro.
Em 15/12/2026, às 20h19, o GitHub passou a recusar os jobs por falta de pagamento ou limite de gasto,
e a esteira parou. Em 16/12/2026 a Diretoria tornou o repositório público de novo para destravar a
esteira e acelerar as correções da semana, deixando para depois o estudo de como aumentar os créditos.

Em 17/12/2026 a sessão agendada do DevOps ainda tomou a ADR-046 como vigente e pausou a fila por cota
(#401). A Diretoria encerrou a pausa e pediu este registro.

## Decisão

1. O repositório é público desde 16/12/2026. Quem troca a visibilidade é a Diretoria, nas
   configurações do GitHub.
2. Enquanto o repositório for público, os minutos do GitHub Actions não são cota limitante. A trava
   de minutos da ADR-031 (aviso aos 70%, pausa aos 85%) fica suspensa, como de 17/11 a 10/12.
   Continuam valendo o limite de 3 entregas em construção e a pausa por limite de uso do Claude.
3. As economias de minutos já feitas continuam valendo.
4. Os cuidados da ADR-032 continuam: gatilhos só da Diretoria ou da automação, e PR de fork sem Secrets.

## Consequências

- Os motivos da ADR-046 para manter o repositório privado voltam a ficar descobertos: o código e o
  histórico ficam visíveis (comercialização, ADR-017), assim como as issues, as discussões e o
  registro das rodadas do Desenvolvedor. A Diretoria aceitou esse custo por ora.
- Pendente: estudar como aumentar os créditos para poder voltar a privado (por exemplo, programa do
  GitHub para organizações sem fins lucrativos, limite de gasto pago ou mover trabalho pesado para
  sessões do Claude). Se o repositório voltar a privado, uma nova ADR substitui esta.
- O DevOps confere a visibilidade real do repositório (`gh api repos/<dono>/<repo> --jq .visibility`)
  antes de calcular cota ou abrir pendência de pausa.
