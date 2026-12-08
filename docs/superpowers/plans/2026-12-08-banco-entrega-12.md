# Plano · Banco, entrega 12 (retirada da memória, do híbrido e das variáveis)

Em partes pequenas, com commit ao fim de cada uma (decisão do DevOps de 08/12).

1. Variáveis `INSTITUICOES`, `DOMINIO`, `PLANILHAS`, `ADMINISTRADORES_INICIAIS` e afins: retirar da configuração; as instituições vêm só do cadastro da rede.
2. Retirar `ArmazenamentoMemoria`, `ArmazenamentoHibrido` e `garantirAbas`: testes dos módulos passam a usar PGlite.
3. Trocar `definirTabela`/`planilha`/`aba` pelos nomes do banco e retirar `tabela.ts` do contrato (só se couber; senão "fica para depois").
