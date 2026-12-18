# Rede: assinatura e pagamento (#357) · andamento

Especificação: `docs/especificacao-rede.md` (seção "Assinatura, planos e controle de pagamento"), ADR-048.

## Entrega 1 de 3: assinatura e vencimento
- [x] Migração `0002_assinaturas`, tabelas `Assinaturas` e `Pagamentos`, catálogo `planos.ts`
- [x] Regras (`assinatura.ts`): situação calculada, vencimento, marcar, estornar, ativar exige pagamento; testes
- [x] Telas da Rede: colunas, Marcar pagamento, Plano e cobrança, página Pagamentos, demonstração
- [x] Verificar, build e PR

## Entrega 2 de 3: apps por plano
- [x] `Instituicao.appsLiberados` vindo da assinatura (`instituicoesCadastradas`); isenta = sem lista
- [x] `plataforma/apps-liberados.ts`: apps fora do plano registrados junto das planilhas; agenda, busca, ligações e indicadores filtram
- [x] Menu, início (apps e pendências), fichas de serviço, alertas do menu, rotas dos 9 apps, Talentos (admin e público)
- [x] Tela Administração › Plano (só leitura) e Ajuda
- [x] Testes `tests/plataforma/apps-por-plano.test.ts`
- [x] Verificar, build e PR
## Entrega 3 de 3: avisos e suspensão automática, manual e Ajuda
- [x] `nucleo/rede/cobranca.ts`: rotina `rodarCobranca` (aviso no vencimento, aviso no 5º dia, suspensão no 6º), idempotente, usuário `sistema`
- [x] Reativação ao pagar só se suspensa por falta de pagamento; reativar à mão limpa a marca
- [x] Rotina da plataforma (`rodarRotina` ganha `cobranca`), faixa de aviso no layout, texto da suspensão por pagamento
- [x] Demonstração: instituição fictícia 3 vencida há 3 dias
- [x] Ajuda (Rede e Administração) e testes `tests/nucleo/rede-cobranca.test.ts`
- [ ] Verificar, build e PR
