/** Armazenamento dos testes: Núcleo e a planilha do módulo no banco (PGlite, como em produção). */
import type { Armazenamento } from '@/nucleo/armazenamento/armazenamento';
import { ArmazenamentoMemoria } from '@/nucleo/armazenamento/memoria';
import { ArmazenamentoHibrido, ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { criarBancoPglite } from '@/nucleo/banco/pglite';
import { TABELAS_DO_NUCLEO } from '@/nucleo/estrutura/tabelas';
import { TABELAS_EDUCACAO } from '../dados/tabelas';

export async function armazenamentoEducacaoNoBanco(): Promise<Armazenamento> {
  return new ArmazenamentoHibrido(
    new ArmazenamentoNucleoBanco(await criarBancoPglite(), [...TABELAS_DO_NUCLEO, ...TABELAS_EDUCACAO]),
    new ArmazenamentoMemoria([]),
    ['nucleo', 'auditoria', 'avaliacao_educacao'],
  );
}
