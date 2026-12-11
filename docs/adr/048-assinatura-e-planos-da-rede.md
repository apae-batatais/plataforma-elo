# ADR-048 · Assinatura, planos e controle de pagamento na Rede

- Situação: proposta (aprovação junto com a especificação da #357)
- Data: 2026-12-11
- Relaciona-se com: ADR-012 (várias instituições), ADR-017 (comercialização), ADR-027 (rotina agendada), ADR-042 (banco por instituição)

## Contexto

O Elo já separa cada instituição (banco e Drive próprios), mas não tem plano nem pagamento. A
Diretoria decidiu em 11/12/2026 (issue #357): sem gateway nesta fase, sem período grátis, público
qualquer OSC, três planos de apps universais, apps setoriais como complemento, tolerância de 5 dias.
Hoje a lista de apps (`MODULOS`) é única para toda a plataforma e a rotina só roda tarefas por instituição ativa.

## Decisão

1. **Assinatura mora no banco da rede** (Operadora), nas tabelas `rede.assinaturas` e `rede.pagamentos`
   (migração `0002_assinaturas` de `migracoes-rede`). Pagamentos só recebem inclusão; correção é estorno.
2. **Catálogo de planos em código** (`src/nucleo/rede/planos.ts`): plano → apps e apps setoriais. Preço fora do
   Elo (a cobrança é por fora, sem gateway).
3. **Situação do pagamento é calculada** a partir do vencimento e da data de hoje (Brasília), não gravada,
   para nunca ficar fora de sincronia. As regras ficam na camada de aplicação, com teste; o banco só guarda.
4. **Apps liberados por instituição** = plano + complementos, calculado na composição (`src/plataforma`).
   Menu, busca, agenda, ligações e rotas tratam app não liberado como inexistente. Os módulos não mudam
   nem se importam (fronteiras preservadas); dados de app fora do plano nunca são apagados.
5. **Avisos e suspensão pela rotina existente** (ADR-027), com uma tarefa nova **da rede** (não por
   instituição), idempotente, que usa o `mudarSituacao` atual com usuário `sistema`.
6. **Sem assinatura = isenta**: nada muda para quem já usa (Apae Batatais) até a Diretoria cadastrar o plano.

## Consequências

- Operadora controla receita e acesso sem integrar com banco ou gateway; a marcação de "pago" é manual
  e depende da disciplina da Administração da rede (erro humano pode suspender quem pagou; o estorno e
  a reativação ao pagar limitam o dano).
- Trocar para gateway no futuro só acrescenta quem marca o pagamento; as regras de vencimento ficam.
- Núcleo (`nucleo/rede`) e plataforma mudam, a pedido da proposta; módulos, não.
- A rotina de 15 minutos do GitHub pode atrasar; avisos e suspensão têm essa folga.
- Adicionar app novo exige decidir em que plano ele entra (uma linha no catálogo).
