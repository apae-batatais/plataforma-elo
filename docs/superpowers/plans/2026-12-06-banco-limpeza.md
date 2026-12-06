# Plano · Banco, entrega 11: limpeza do código de planilha (#303)

Todos os módulos já guardam no banco (entregas 1 a 10). Esta entrega tira o Google Planilhas do caminho
dos dados e da área da rede. O Drive continua só para anexos (pastas) e o login do Google continua.

1. Armazenamento em memória passa a ser só de teste (`tests/apoio/memoria.ts`); `google-planilhas.ts` sai; `garantirAbas` sai do contrato.
2. `aplicacao.ts`: produção exige banco da instituição; demonstração sem armazenamento híbrido.
3. `plataforma/rede.ts`: produção exige `BANCO_REDE_URL`; demonstração da rede em PGlite.
4. Rede (`nucleo/rede/rede.ts` e telas): conferência passa a ser pasta de anexos + banco + configuração inicial; "Preparar estrutura" vira "Aplicar atualização".
5. `prepararEstrutura` só grava a configuração inicial (perfis, permissões, áreas, unidades); telas do Núcleo e dos módulos sem "planilha/aba".
6. Ajuda, documentos (termo, guia, transferência, especificação da rede, roadmap), CLAUDE.md.
