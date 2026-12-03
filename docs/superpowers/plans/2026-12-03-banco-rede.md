# Plano · Banco, entrega 3: Rede e banco de cada instituição (#303)

Desenho: seção "Entrega 3" em `docs/especificacao-banco-de-dados.md`.

1. Migração da rede (`migracoes-rede/0001_rede.sql`) e `ArmazenamentoNucleoBanco` com tabelas configuráveis.
2. API do Neon (`neon-api.ts`), criação/atualização/situação do banco (`provisionar.ts`), fábrica de demonstração (PGlite).
3. Casos de uso da rede (`rede/banco-da-instituicao.ts`) e botões "Criar banco" / "Atualizar banco" na área da rede.
4. Aplicação por instituição usa o banco criado (Núcleo no Postgres); banco atrás do código mostra "O Elo está sendo atualizado".
5. Rede no banco quando há `BANCO_REDE_URL`; rotina com horários novos; chaves e roteiro da Operadora.
6. Testes: `tests/nucleo/banco-da-instituicao.test.ts`, `tests/nucleo/rede-no-banco.test.ts`.
