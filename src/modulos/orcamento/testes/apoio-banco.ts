/** Armazenamento dos testes do Orçamento: Núcleo e as três planilhas do módulo no banco (PGlite, como em produção). */
import type { Armazenamento } from '@/nucleo/armazenamento/armazenamento';
import { ArmazenamentoMemoria } from '@/nucleo/armazenamento/memoria';
import { ArmazenamentoHibrido, ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { criarBancoPglite } from '@/nucleo/banco/pglite';
import { TABELAS_DO_NUCLEO } from '@/nucleo/estrutura/tabelas';
import { TABELAS_ORCAMENTO } from '../dados/tabelas';

export async function armazenamentoOrcamentoNoBanco(): Promise<Armazenamento> {
  return new ArmazenamentoHibrido(
    new ArmazenamentoNucleoBanco(await criarBancoPglite(), [...TABELAS_DO_NUCLEO, ...TABELAS_ORCAMENTO]),
    new ArmazenamentoMemoria([]),
    ['nucleo', 'auditoria', 'orcamento', 'orcamento_folha', 'orcamento_execucao'],
  );
}
