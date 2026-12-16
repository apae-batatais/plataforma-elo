# Perfis de acesso editáveis (#375): plano e andamento

Especificação: `docs/especificacao-perfis-de-acesso.md` · ADR-049.

- [x] 1. Níveis novos (`core.<cadastro>.ler/escrever/excluir`) em Pessoas, Serviços, Acessos e Áreas; `PERMISSOES_INICIAIS`; migração das antigas em "Aplicar atualização" (`planejarMigracaoDePermissoes`); conferência avisa "Atualizar".
- [x] 2. Casos de uso de perfis (`src/nucleo/acesso/perfis.ts`): listar, abrir, criar, salvar, encerrar, reativar, com auditoria e travas.
- [x] 3. Tela `/admin/perfis` e editor `/admin/perfis/editor`, item de menu, Ajuda.
- [x] 4. Verificação completa (1952 testes) e build verdes; PR aberto.
