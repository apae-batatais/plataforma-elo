/** Armazenamento dos testes: Núcleo e Requisições no banco (PGlite, como em produção); o Orçamento fica em memória. */
import { ArmazenamentoMemoria } from '@/nucleo/armazenamento/memoria';
import type { Armazenamento } from '@/nucleo/armazenamento/armazenamento';
import { ArmazenamentoHibrido, ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { criarBancoPglite } from '@/nucleo/banco/pglite';
import { TABELAS_DO_NUCLEO } from '@/nucleo/estrutura/tabelas';
import { TABELAS_REQUISICOES } from '../dados/tabelas';

export async function armazenamentoNoBanco(): Promise<Armazenamento> {
  return new ArmazenamentoHibrido(
    new ArmazenamentoNucleoBanco(await criarBancoPglite(), [...TABELAS_DO_NUCLEO, ...TABELAS_REQUISICOES]),
    new ArmazenamentoMemoria(['orcamento', 'orcamento_folha']),
    ['nucleo', 'auditoria', 'requisicoes'],
  );
}
