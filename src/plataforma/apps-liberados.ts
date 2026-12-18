/**
 * Apps liberados pelo plano da instituição (ADR-048, proposta #357).
 * Instituição sem assinatura (isenta) vê todos os apps. App fora do plano some do menu, da busca, da agenda,
 * das ligações entre apps e das rotas; os dados dele ficam guardados. Quem chama as funções de agenda, busca,
 * ligações e indicadores não precisa passar nada: `obterAplicacao` registra os apps fora do plano junto das planilhas.
 */
import { APPS_DO_PLANO, COMPLEMENTOS } from '@/nucleo/rede/planos';
import type { Dados } from '@/nucleo/dados/tabela';

/** Todos os apps que dependem de plano (o Núcleo nunca sai). */
export const APPS_COM_PLANO: readonly string[] = [...new Set([...Object.values(APPS_DO_PLANO).flat(), ...COMPLEMENTOS])];

/** Apps fora do plano. `undefined` (isenta) = nenhum. */
export function desligadosPorPlano(liberados: readonly string[] | undefined): ReadonlySet<string> {
  if (!liberados) return new Set();
  return new Set(APPS_COM_PLANO.filter((a) => !liberados.includes(a)));
}

const registrados = new WeakMap<object, ReadonlySet<string>>();

/** Guarda, junto das planilhas da requisição, os apps fora do plano. */
export function lembrarDesligados(p: Dados, desligados: ReadonlySet<string>): void {
  registrados.set(p, desligados);
}

/** Os apps fora do plano desta instituição somados aos que o chamador já desliga (testes). */
export function desligadosDe(p: Dados, extra?: ReadonlySet<string>): ReadonlySet<string> | undefined {
  const plano = registrados.get(p);
  if (!plano?.size) return extra;
  return extra?.size ? new Set([...plano, ...extra]) : plano;
}
