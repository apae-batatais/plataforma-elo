# Plano · Banco, entrega 12 (retirada da memória, do híbrido e das variáveis)

**Superado em 08/12 (nota do DevOps).** A parte 1 (variáveis) virou o PR #340. As partes 2 e 3
viraram a proposta #343, especificada no PR #344 em 5 partes (testes do Núcleo, plataforma,
módulos, retirada, nomes) — ver `docs/superpowers/plans/2026-12-08-banco-limpeza-343.md` e seu
andamento, não este arquivo, ao retomar a construção da #343.

Em partes pequenas, com commit ao fim de cada uma (decisão do DevOps de 08/12).

1. Variáveis `INSTITUICOES`, `DOMINIO`, `PLANILHAS`, `ADMINISTRADORES_INICIAIS` e afins: retirar da configuração; as instituições vêm só do cadastro da rede.
2. Retirar `ArmazenamentoMemoria`, `ArmazenamentoHibrido` e `garantirAbas`: testes dos módulos passam a usar PGlite.
3. Trocar `definirTabela`/`planilha`/`aba` pelos nomes do banco e retirar `tabela.ts` do contrato (só se couber; senão "fica para depois").
