// Fila de construção (ADR-031): no máximo 3 entregas em construção ao mesmo tempo, na ordem das
// etiquetas de prioridade (#317), e pausa quando a cota de minutos do GitHub Actions passa de 85%.
//
// - Ocupa vaga a issue em "Em construção" sem "pergunta aberta" (quem espera a Diretoria não gasta
//   minutos). As que esperam em "Pronta para construir" são chamadas quando abre vaga.
// - Pausa: uma issue aberta com a etiqueta "cota: pausa" (aberta pelo DevOps ao passar de 85%).
//   Enquanto ela existir, nenhuma entrega nova começa; as que estão em construção terminam.
// - Proposta mãe (com sub-issues) não entra na fila nem ocupa vaga: quem é construída é cada sub-issue.
//   Sem isso, a mãe em "Em construção" segurava vaga sem trabalho e, chamada, construía de novo a
//   entrega de uma filha (PRs duplicados #259 e #260, achado no raio-x de 22/11/2026).
// - Ordem: etiqueta de prioridade ("prioridade: alta", "prioridade: média", "prioridade: baixa";
//   sem etiqueta conta como média) e, no empate, a issue mais antiga (menor número). O quadro não é
//   lido (#317): a Diretoria usa o quadro só para olhar.
//
// As funções puras têm teste em tests/fluxo/fila.test.ts.

import { aplicar, etapaDaEtiqueta, temPerguntaAberta } from './fluxo-quadro.mjs';

export const LIMITE_EM_CONSTRUCAO = 3;
export const ETIQUETA_PAUSA = 'cota: pausa';
export const PRIORIDADES = ['prioridade: alta', 'prioridade: média', 'prioridade: baixa'];

const nomes = (issue) => (issue.labels ?? []).map((l) => (typeof l === 'string' ? l : l.name));
/** App da issue pela etiqueta "app: …" ("app: novo" não conta: cada app novo é diferente). */
const appDe = (issue) => nomes(issue).find((n) => n.startsWith('app: ') && n !== 'app: novo') ?? null;
/** Proposta mãe: tem sub-issues (o GitHub informa o resumo em `sub_issues_summary`). */
export const ehMae = (issue) => (issue.sub_issues_summary?.total ?? 0) > 0;
/** 0 = alta, 1 = média (também sem etiqueta), 2 = baixa; com mais de uma, vale a mais alta. */
export function prioridadeDe(issue) {
  const n = nomes(issue).map((e) => PRIORIDADES.indexOf(e.toLowerCase())).filter((i) => i >= 0);
  return n.length ? Math.min(...n) : 1;
}
const etapa = (issue) => nomes(issue).map(etapaDaEtiqueta).find(Boolean) ?? null;

/** A issue ocupa uma vaga de construção (está em construção e não espera resposta da Diretoria). */
export function ocupaVaga(issue) {
  return issue.state !== 'closed' && !ehMae(issue) && etapa(issue) === 'Em construção' && !temPerguntaAberta(nomes(issue));
}

/**
 * Quais issues prontas chamar agora.
 * @param {{ abertas: any[], pausa?: boolean, limite?: number }} p
 *   abertas: issues abertas (com etiquetas).
 * @returns {{ chamar: number[], motivo: string }}
 */
export function escolherProximas({ abertas, pausa = false, limite = LIMITE_EM_CONSTRUCAO }) {
  const prontas = abertas.filter((i) => i.state !== 'closed' && !ehMae(i) && etapa(i) === 'Pronta para construir');
  if (!prontas.length) return { chamar: [], motivo: 'nenhuma proposta pronta para construir' };
  if (pausa) return { chamar: [], motivo: `pausa por cota (etiqueta "${ETIQUETA_PAUSA}")` };
  const vagas = limite - abertas.filter(ocupaVaga).length;
  if (vagas <= 0) return { chamar: [], motivo: `já há ${limite} entregas em construção` };
  const fila = [...prontas].sort((a, b) => prioridadeDe(a) - prioridadeDe(b) || a.number - b.number);
  // Controle de conflitos: evita duas entregas do mesmo app ao mesmo tempo (mexem nos mesmos
  // arquivos). Primeiro, na ordem, as de app que não está em construção; se ainda sobrar vaga e
  // não houver alternativa, completa na ordem (a vaga não fica parada).
  const ocupados = new Set(abertas.filter(ocupaVaga).map(appDe).filter(Boolean));
  const escolhidas = [];
  for (const i of fila) {
    if (escolhidas.length >= vagas) break;
    const app = appDe(i);
    if (app && ocupados.has(app)) continue;
    escolhidas.push(i);
    if (app) ocupados.add(app);
  }
  for (const i of fila) {
    if (escolhidas.length >= vagas) break;
    if (!escolhidas.includes(i)) escolhidas.push(i);
  }
  return { chamar: escolhidas.map((i) => i.number), motivo: `${vagas} vaga(s)` };
}

/**
 * Chama o Desenvolvedor das próximas propostas da fila, se houver vaga e não houver pausa.
 * Põe cada uma em "Em construção" antes de chamar, para a próxima conferência já contar a vaga.
 * @param {{ github: any, context: any, core: any, tokenQuadro?: string, numeroQuadro?: string }} opcoes
 * @returns {Promise<number[]>} issues chamadas
 */
export async function chamarProximas({ github, context, core, tokenQuadro, numeroQuadro }) {
  const { owner, repo } = context.repo;
  const abertas = (await github.paginate(github.rest.issues.listForRepo, { owner, repo, state: 'open', per_page: 100 })).filter(
    (i) => !i.pull_request,
  );
  const pausa = abertas.some((i) => nomes(i).includes(ETIQUETA_PAUSA));
  const { chamar, motivo } = escolherProximas({ abertas, pausa });
  core.info(`Fila: ${motivo}${chamar.length ? `; chamando #${chamar.join(', #')}` : ''}`);
  for (const n of chamar) {
    await aplicar({ github, context, core, tokenQuadro, numeroQuadro, lista: [{ issue: n, etapa: 'Em construção' }] });
    await github.rest.actions.createWorkflowDispatch({ owner, repo, workflow_id: 'claude-desenvolvedor.yml', ref: 'main', inputs: { issue: String(n) } });
  }
  return chamar;
}

