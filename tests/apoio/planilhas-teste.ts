import { ArmazenamentoMemoria } from '@/nucleo/armazenamento/memoria';
import type { Planilhas } from '@/nucleo/armazenamento/tabela';
import { prepararEstrutura } from '@/nucleo/estrutura/preparar';
import { popularDadosFicticios, UNIDADES_FICTICIAS } from '@/nucleo/estrutura/dados-ficticios';
import { ArmazenamentoHibrido, ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { PLANILHAS_NO_BANCO_DA_PLATAFORMA, TABELAS_NO_BANCO } from '@/plataforma/registro-modulos';
import { criarBancoPglite } from '@/nucleo/banco/pglite';

/**
 * Planilhas em memória com a estrutura do Núcleo (e, opcionalmente, os dados fictícios).
 * Com `noBanco`, o Núcleo ("nucleo" e "auditoria") fica no banco (PGlite) e o resto em memória, como na demonstração.
 */
export async function planilhasDeTeste(opcoes: { comDadosFicticios?: boolean; extras?: string[]; noBanco?: boolean } = {}): Promise<Planilhas> {
  const memoria = new ArmazenamentoMemoria(['nucleo', 'auditoria', ...(opcoes.extras ?? [])]);
  const noBanco = opcoes.noBanco ?? process.env.ELO_TESTE_NUCLEO_NO_BANCO === '1';
  const armazenamento = noBanco ? new ArmazenamentoHibrido(new ArmazenamentoNucleoBanco(await criarBancoPglite(), TABELAS_NO_BANCO), memoria, PLANILHAS_NO_BANCO_DA_PLATAFORMA) : memoria;
  const p: Planilhas = { armazenamento, idDe: (c) => c };
  await prepararEstrutura(p, {}, 'sistema', UNIDADES_FICTICIAS);
  if (opcoes.comDadosFicticios) await popularDadosFicticios(p);
  return p;
}
