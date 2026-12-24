/**
 * Agenda da semana da tela principal (ADR-055): só o que é da pessoa.
 * Junta o que cada app devolve em `agendaDaPessoa`, mantém hoje e os 6 dias seguintes mais as atrasadas,
 * ordena e corta. Nada é guardado; cada app já decidiu o que é da pessoa.
 */
import type { Autorizador } from '@/nucleo/acesso/autorizador';
import type { Dados } from '@/nucleo/dados/tabela';
import { hojeEmBrasilia, type ItemDaAgenda } from '@/nucleo/modulos/agenda-busca';
import { desligadosDe } from './apps-liberados';
import { FONTES } from './fontes-agenda-busca';
import { MODULOS } from './registro-modulos';
import { nomeDoApp } from './agenda';

export const MAX_ITENS_DA_SEMANA = 8;
export const DIAS_DA_SEMANA = 7;

export interface ItemDaSemana extends ItemDaAgenda {
  atrasada: boolean;
}

export interface AgendaDaSemana {
  hoje: string;
  /** Último dia da janela (hoje + 6). */
  ate: string;
  itens: ItemDaSemana[];
  /** Quantos itens couberam na janela além dos mostrados. */
  semMostrar: number;
  /** Nomes dos apps que não puderam ser lidos. */
  falhas: string[];
}

const somarDias = (dia: string, n: number) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Escolhe, ordena e corta os itens (função pura, para testar sem banco). */
export function montarAgendaDaSemana(itens: readonly ItemDaAgenda[], hoje: string): Omit<AgendaDaSemana, 'falhas'> {
  const ate = somarDias(hoje, DIAS_DA_SEMANA - 1);
  const naJanela = itens
    .filter((i): i is ItemDaAgenda & { data: string } => i.data !== null && i.data <= ate)
    .map((i) => ({ ...i, atrasada: i.vencivel && i.data < hoje }))
    // Item que não vence e já passou não é "da semana".
    .filter((i) => i.data >= hoje || i.atrasada)
    .sort((a, b) => Number(b.atrasada) - Number(a.atrasada) || a.data.localeCompare(b.data) || a.titulo.localeCompare(b.titulo, 'pt-BR'));
  return { hoje, ate, itens: naJanela.slice(0, MAX_ITENS_DA_SEMANA), semMostrar: Math.max(0, naJanela.length - MAX_ITENS_DA_SEMANA) };
}

/** Lê a agenda da pessoa nos apps ativos. Falha de um app não derruba os outros. */
export async function lerAgendaDaSemana(
  p: Dados,
  quem: Autorizador,
  opcoes: { agora?: Date; desligados?: ReadonlySet<string> } = {},
): Promise<AgendaDaSemana> {
  const agora = opcoes.agora ?? new Date();
  const fontes = FONTES.filter((f) => f.agendaDaPessoa && !desligadosDe(p, opcoes.desligados)?.has(f.id) && MODULOS.some((m) => m.id === f.id));
  const lidas = await Promise.allSettled(fontes.map((f) => f.agendaDaPessoa!(p, quem)));
  const itens: ItemDaAgenda[] = [];
  const falhas: string[] = [];
  lidas.forEach((r, i) => (r.status === 'fulfilled' ? itens.push(...r.value) : falhas.push(nomeDoApp(fontes[i].id))));
  return { ...montarAgendaDaSemana(itens, hojeEmBrasilia(agora)), falhas };
}
