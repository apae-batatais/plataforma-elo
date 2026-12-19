# Erros das ações de Administração (#381) — andamento

- [x] Componente `FormularioComErro` (`src/ui/formulario-com-erro.tsx`); `FormularioConfirmado` e `BotaoEnviar` passam a usá-lo.
- [x] As ações de Acessos, Áreas, Serviços, Cargos, Modelos de etapas, Vagas e Feriados devolvem `{ erro }` em vez de redirecionar.
- [x] Telas trocam `<form action>` por `FormularioComErro`; teste em `tests/app/erros-das-acoes-admin.test.ts`.
- [x] Verificação completa (2 testes lentos passaram isolados) e build verdes; PR aberto.
