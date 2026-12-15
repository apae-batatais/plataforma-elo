import type { Dados } from '@/nucleo/dados/tabela';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { migracoesDaRede } from '@/nucleo/banco/migracoes';
import { criarBancoPglite } from '@/nucleo/banco/pglite';
import { TABELAS_DA_REDE } from '@/nucleo/rede/rede';
import { TABELAS_NO_BANCO } from '@/plataforma/registro-modulos';

/** Banco da Operadora (cadastro da rede) em PGlite, com as migrações da rede. */
export async function redeDeTeste(): Promise<Dados> {
  const banco = await criarBancoPglite({ migracoes: migracoesDaRede() });
  return { armazenamento: new ArmazenamentoNucleoBanco(banco, TABELAS_DA_REDE) };
}

/** Banco de uma instituição (Núcleo e módulos) em PGlite, sem configuração inicial. */
export async function bancoDaInstituicaoDeTeste(): Promise<Dados> {
  return { armazenamento: new ArmazenamentoNucleoBanco(await criarBancoPglite(), TABELAS_NO_BANCO) };
}
