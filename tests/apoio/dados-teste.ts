import type { Dados } from '@/nucleo/dados/tabela';
import { prepararEstrutura } from '@/nucleo/estrutura/preparar';
import { popularDadosFicticios, UNIDADES_FICTICIAS } from '@/nucleo/estrutura/dados-ficticios';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { TABELAS_NO_BANCO } from '@/plataforma/registro-modulos';
import { bancoSeparadoDeTeste, novoBancoMigrado } from './banco-migrado';

/**
 * Dados de teste no Postgres (PGlite) com as migrações reais, a estrutura do Núcleo e, opcionalmente,
 * os dados fictícios. É o mesmo armazenamento da produção (ADR-042, ADR-045).
 * `separado`: banco independente, para o teste que usa dois ao mesmo tempo (o padrão reaproveita o do arquivo).
 * `extras` e `noBanco` são aceitos só para não quebrar quem já os passa; não têm mais efeito.
 */
export async function dadosDeTeste(opcoes: { comDadosFicticios?: boolean; extras?: string[]; noBanco?: boolean; separado?: boolean } = {}): Promise<Dados> {
  const armazenamento = new ArmazenamentoNucleoBanco(opcoes.separado ? await bancoSeparadoDeTeste() : await novoBancoMigrado(), TABELAS_NO_BANCO);
  const p: Dados = { armazenamento };
  await prepararEstrutura(p, {}, 'sistema', UNIDADES_FICTICIAS);
  if (opcoes.comDadosFicticios) await popularDadosFicticios(p);
  return p;
}

/** Só o armazenamento (banco migrado, sem preparar a estrutura), para testes que montam o resto sozinhos. */
export async function armazenamentoDeTeste(): Promise<ArmazenamentoNucleoBanco> {
  return new ArmazenamentoNucleoBanco(await novoBancoMigrado(), TABELAS_NO_BANCO);
}
