# Endereço único (#424) — andamento

Especificação: `docs/especificacao-rede-endereco-unico.md`; ADR-052. Três entregas.

- [x] **Entrega 1 de 3 — Talentos pelo caminho `/i/<código>/talentos`.** Middleware (`src/middleware.ts`) reescreve para as
  páginas de `/talentos` e põe o código no cabeçalho interno `x-elo-instituicao` (sempre apagado do que vem do navegador);
  `instituicaoAtual()` usa esse código quando existe. Links, redirecionamentos e e-mails do candidato levam o prefixo;
  cookie do candidato com `path: '/'`. Link "Abrir a vitrine de vagas" na lista da Rede. O acesso antigo por endereço
  da instituição continua valendo até a entrega 2.
- [ ] Entrega 2 de 3 — registro central e entrada única.
- [ ] Entrega 3 de 3 — troca sem sair e registro pela Administração.
