# Endereço único (#424) — andamento

Especificação: `docs/especificacao-rede-endereco-unico.md`; ADR-052. Três entregas.

- [x] **Entrega 1 de 3 — Talentos pelo caminho `/i/<código>/talentos`.** Middleware (`src/middleware.ts`) reescreve para as
  páginas de `/talentos` e põe o código no cabeçalho interno `x-elo-instituicao` (sempre apagado do que vem do navegador);
  `instituicaoAtual()` usa esse código quando existe. Links, redirecionamentos e e-mails do candidato levam o prefixo;
  cookie do candidato com `path: '/'`. Link "Abrir a vitrine de vagas" na lista da Rede. O acesso antigo por endereço
  da instituição continua valendo até a entrega 2.
- [x] **Entrega 2 de 3 — registro central e entrada única.** Migração rede `0003` (`rede.acessos`, `entrada_por_dominio`,
  `dominio` opcional); `src/nucleo/rede/acessos.ts` (regras 2 e 8, registro dos administradores iniciais ao salvar o
  cadastro); `instituicaoAtual()` pela sessão em produção (sem sessão: `ErroInstituicao` `sem_sessao`); `src/plataforma/entrada.ts`
  (descoberta, escolha pendente em cookie assinado); `/entrar` genérica, `/entrar/instituicao`; redirecionamento ao
  `ENDERECO_DO_ELO` no middleware (regra 9); Rede sem "Endereços" e com "Entrada pelo domínio" e contagem de acessos;
  demonstração com pessoa de duas instituições.
- [x] **Entrega 3 de 3 — troca sem sair e registro pela Administração.** `comRegistroDeAcessos` (regra 7) nas ações de Acessos
  (cadastrar, lote, desativar), sem restrição de domínio no e-mail; `/trocar-instituicao` + item no menu (só com mais de uma);
  `trocarInstituicao` refaz as regras 2 e 3 (regra 6); Ajuda e documentos atualizados.
