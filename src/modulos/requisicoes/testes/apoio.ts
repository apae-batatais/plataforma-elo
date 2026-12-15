/** Armazenamento dos testes: Núcleo e Requisições no banco (PGlite, como em produção); o Orçamento fica em memória. */
import type { Armazenamento } from '@/nucleo/armazenamento/armazenamento';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { novoBancoMigrado } from '../../../../tests/apoio/banco-migrado';
import { TABELAS_DO_NUCLEO } from '@/nucleo/estrutura/tabelas';
import { TABELAS_REQUISICOES } from '../dados/tabelas';

export async function armazenamentoNoBanco(): Promise<Armazenamento> {
  return new ArmazenamentoNucleoBanco(await novoBancoMigrado(), [...TABELAS_DO_NUCLEO, ...TABELAS_REQUISICOES]);
}
