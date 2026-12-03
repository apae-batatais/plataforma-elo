import { criarBancoPglite } from '@/nucleo/banco/pglite';
import type { Banco } from '@/nucleo/banco/banco';
import type { Migracao } from '@/nucleo/banco/migracoes';

/**
 * Banco para testes: Postgres em PGlite com as migrações do Núcleo (e as extras do teste), conectado como
 * o papel da aplicação (sem DELETE). Substitui `planilhasDeTeste` à medida que cada módulo troca de armazenamento.
 */
export async function bancoDeTeste(opcoes: { migracoesExtras?: readonly Omit<Migracao, 'numero'>[] } = {}): Promise<Banco> {
  const { migracoesDoNucleo } = await import('@/nucleo/banco/migracoes');
  const base = migracoesDoNucleo();
  const extras = (opcoes.migracoesExtras ?? []).map((m, i) => ({ ...m, numero: base.length + i + 1 }));
  return criarBancoPglite({ migracoes: [...base, ...extras] });
}
