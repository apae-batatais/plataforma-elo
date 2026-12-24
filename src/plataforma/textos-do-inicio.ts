/** Textos (funções puras) dos cartões de indicador da tela principal (ADR-055). */
import { formatarValor } from '@/ui/formato';
import type { ExecucaoNoInicio, TempoNoInicio } from './indicadores-gerenciais';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "2026-03" vira "março". */
export function nomeDoMes(mes: string): string {
  return MESES[Number(mes.slice(5, 7)) - 1] ?? mes;
}

export const horasUteis = (h: number) => `${formatarValor(h, 'numero')} h úteis`;

/** Título em forma de conclusão do cartão de tempo. */
export function tituloDoTempo(t: TempoNoInicio): string {
  if (t.mediaHoras === null) return 'Nenhuma requisição concluída nos últimos 3 meses';
  return `Requisições levam ${horasUteis(t.mediaHoras)} para serem atendidas, ${t.dentroDoCombinado ? 'dentro do' : 'acima do'} prazo combinado`;
}

/** Título em forma de conclusão do cartão de execução (usa a primeira medida, a despesa). */
export function tituloDaExecucao(e: ExecucaoNoInicio): string {
  const d = e.medidas[0];
  const nome = e.nivel === 'escopo' ? 'Despesa dos seus serviços' : 'Despesa';
  if (!e.previsaoAprovada || d.execucao === null) return `${nome} de ${e.ano}: sem Previsão aprovada para comparar`;
  const ate = e.ate ? ` até ${nomeDoMes(e.ate)}` : '';
  return `${nome} ${e.nivel === 'escopo' ? 'executaram' : 'executou'} ${formatarValor(d.execucao, 'pct')} do previsto${ate}`;
}
