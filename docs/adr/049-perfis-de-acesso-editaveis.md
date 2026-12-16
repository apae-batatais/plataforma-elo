# ADR-049 · Perfis de acesso editáveis e níveis de permissão nos cadastros do Núcleo

- Situação: aceita (especificação aprovada no PR #377; construída na entrega #375)
- Data: 2026-12-15
- Relaciona-se com: ADR-011 (camada de aplicação), ADR-035 (cadastro de pessoa), ADR-042 (banco por instituição)

## Contexto

Os perfis e suas permissões vêm do código (`PERFIS_INICIAIS` e `PERMISSOES_INICIAIS`) e são gravados
nas tabelas `Perfis` e `PerfilPermissoes` pela "Aplicar atualização". Não há tela para criar perfil nem
para mudar as permissões de um perfil. Nos cadastros do Núcleo, as permissões são soltas e com nomes
diferentes (`pessoas.ver`, `pessoas.editar`, `organizacao.gerenciar`, `acessos.gerenciar`).

## Decisão

1. **Perfil e permissão continuam nas tabelas de hoje** (`Perfis`, `PerfilPermissoes`); nenhuma tabela nova.
   A tela grava nelas pela camada de aplicação, com auditoria. O código só **semeia** os perfis fixos; depois
   disso, o que está no banco manda.
2. **Três níveis por cadastro do Núcleo**: `core.<cadastro>.ler`, `.escrever` e `.excluir`, para `pessoas`,
   `servicos`, `acessos`, `areas` e `unidades`. "Excluir" é sempre encerrar e reativar (regra 6). Os níveis são
   escolhidos na tela de forma encadeada (excluir exige escrever, que exige ler) e **o servidor também valida**.
3. **Editar perfis é uma permissão própria**, `core.perfis.gerenciar`, separada de `core.acessos.*`: quem edita
   perfil pode dar a si mesmo qualquer poder, então só o Administrador da plataforma a recebe por padrão.
4. **Trava contra escalada e contra bloqueio**: ninguém concede a um perfil uma permissão que ele mesmo não
   tem em escopo global; as permissões `core.acessos.*` e `core.perfis.gerenciar` do Administrador da
   plataforma não podem ser retiradas.
5. **Migração das permissões atuais** por uma etapa única e repetível (idempotente) dentro da "Aplicar
   atualização", sem SQL de regra: cada permissão antiga vira as novas que preservam exatamente o que o perfil
   já podia fazer (tabela na especificação). As antigas trocadas são encerradas (`ativo = FALSE`), não apagadas.
6. **`core.organizacao.gerenciar` continua existindo**: vários apps e a Administração usam essa permissão como
   "é administrador" (menus, layouts, estrutura). Ela só deixa de controlar Serviços, Áreas e Unidades.
7. **Permissões dos módulos ficam como estão** e aparecem na tela só para consulta.
8. A "Aplicar atualização" **nunca devolve** permissão que a Diretoria retirou de um perfil: ela compara com a
   lista completa da aba (inclusive linhas encerradas), como já faz.

## Consequências

- A Diretoria passa a ajustar perfis sem código; o custo é o risco de configurar errado. Mitigação: trava
  de escalada, auditoria de cada mudança e perfis fixos que nunca são apagados.
- Toda checagem de Pessoas, Serviços, Áreas e Acessos muda de nome de permissão; testes de quem vê e quem
  altera são refeitos nos novos nomes e continuam provando o comportamento de hoje.
- Perfil novo só ganha acesso aos apps quando a edição das permissões dos módulos entrar (roadmap).
- Quando um módulo ganhar nova permissão, ela nasce nos perfis fixos pelo código e na tela de consulta.
