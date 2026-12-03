# Plano · Banco Postgres, entrega 1 de 12: base do banco (#303)

Especificação: `docs/especificacao-banco-de-dados.md` · ADR-042.

Escopo: `src/nucleo/banco/` com contrato `Banco`, PGlite (demonstração/testes), Neon (produção, sem teste
automático: não há credenciais), migrações SQL numeradas, papéis sem `DELETE`, gravação com a versão lida,
auditoria só de inclusão, conexão cifrada, `bancoDeTeste`. Nenhum módulo troca de armazenamento aqui:
o site continua nas planilhas até a entrega 2.

Fora desta entrega (ficam para as seguintes): Drizzle (ver decisões), tabelas do Núcleo (entrega 2),
criação de projeto no Neon pela API e tela da rede (entrega 3), retirada da cópia diária do texto da ADR (feita aqui).
