/** Armazenamento dos testes do Orçamento: Núcleo e as três planilhas do módulo no banco (PGlite, como em produção). */
import type { Armazenamento } from '@/nucleo/armazenamento/armazenamento';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { novoBancoMigrado } from '../../../../tests/apoio/banco-migrado';
import { TABELAS_DO_NUCLEO } from '@/nucleo/estrutura/tabelas';
import { TABELAS_ORCAMENTO } from '../dados/tabelas';

export async function armazenamentoOrcamentoNoBanco(): Promise<Armazenamento> {
  return new ArmazenamentoNucleoBanco(await novoBancoMigrado(), [...TABELAS_DO_NUCLEO, ...TABELAS_ORCAMENTO]);
}
