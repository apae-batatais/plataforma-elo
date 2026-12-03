# Plano · Banco, entrega 2: Núcleo (#303)

Desenho: seção "Banco de dados do Núcleo" em `docs/especificacao-banco-de-dados.md` (exceção da Diretoria de 03/12/2026).

1. Migração `0002_nucleo.sql`: 14 tabelas do Núcleo (mesmas colunas das abas, tipos próprios, chaves, sigilo em comentário).
2. `ArmazenamentoNucleoBanco`: abas "nucleo" e "auditoria" no Postgres, atrás do contrato `Armazenamento` (apps e Autorizador não mudam); `ArmazenamentoHibrido` mantém os módulos nas planilhas.
3. Demonstração e prévias usam o Núcleo em PGlite; produção segue nas planilhas até a entrega 3.
4. Testes: `tests/nucleo/nucleo-no-banco.test.ts` e a suíte inteira rodada com `ELO_TESTE_NUCLEO_NO_BANCO=1` (Núcleo no banco).
