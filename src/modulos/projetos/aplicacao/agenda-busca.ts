/** Agenda única e busca única (ADR-024): o que a pessoa já vê em Projetos, nada além. */
import type { Autorizador } from '@/nucleo/acesso/autorizador';
import { lerTabelas, type Dados } from '@/nucleo/dados/tabela';
import { contem, MAX_RESULTADOS_POR_APP, type ItemDaAgenda, type ResultadoDaBusca } from '@/nucleo/modulos/agenda-busca';
import { Atividades, Projetos } from '../dados/tabelas';
import { ETAPAS_ENCERRADAS, NOME_ETAPA } from '../dominio/projeto';
import { equipesAtivas, lerConfig, podeVerProjeto } from './comum';

async function projetosVisiveis(p: Dados, quem: Autorizador) {
  if (!quem.temPermissaoAlgumEscopo('projetos.acessar')) return [];
  const [[projetos], config, equipes] = await Promise.all([lerTabelas(p, [Projetos] as const), lerConfig(p), equipesAtivas(p)]);
  return projetos.ativos().filter((r) => podeVerProjeto(quem, r, config, equipes.get(r.id)));
}

/** Início e fim previstos dos projetos abertos. */
export async function itensDaAgenda(p: Dados, quem: Autorizador): Promise<ItemDaAgenda[]> {
  const itens: ItemDaAgenda[] = [];
  for (const r of (await projetosVisiveis(p, quem)).filter((x) => !ETAPAS_ENCERRADAS.has(x.etapa))) {
    const base = { app: 'projetos', ate: null, mes: null, servico: r.servico ?? null, href: `/projetos/${r.id}` };
    if (r.inicio_previsto) itens.push({ ...base, tipo: 'Início previsto', titulo: `Início previsto: ${r.titulo}`, data: r.inicio_previsto, vencivel: false });
    if (r.fim_previsto) itens.push({ ...base, tipo: 'Fim previsto', titulo: `Fim previsto: ${r.titulo}`, data: r.fim_previsto, vencivel: true });
  }
  return itens;
}

/**
 * Agenda da pessoa (ADR-055): atividades em aberto em que ela é a responsável, de projeto ainda aberto
 * e que ela ainda pode ver. A data é o prazo (`fim_previsto`).
 */
export async function atividadesDaPessoa(p: Dados, quem: Autorizador): Promise<ItemDaAgenda[]> {
  const abertos = (await projetosVisiveis(p, quem)).filter((x) => !ETAPAS_ENCERRADAS.has(x.etapa));
  if (abertos.length === 0) return [];
  const [atividades] = await lerTabelas(p, [Atividades] as const);
  const eu = quem.email.trim().toLowerCase();
  const itens: ItemDaAgenda[] = [];
  for (const a of atividades.ativos()) {
    if (a.responsavel.trim().toLowerCase() !== eu || (a.situacao !== 'a_fazer' && a.situacao !== 'em_andamento') || !a.fim_previsto) continue;
    const r = abertos.find((x) => x.id === a.projeto_id);
    if (!r) continue;
    itens.push({
      app: 'projetos',
      tipo: 'Atividade',
      titulo: `Atividade: ${a.descricao} (${r.titulo})`,
      data: a.fim_previsto,
      ate: null,
      mes: null,
      servico: r.servico ?? null,
      href: `/projetos/${r.id}`,
      vencivel: true,
    });
  }
  return itens;
}

/** Projetos por código ou título. */
export async function buscar(p: Dados, quem: Autorizador, termo: string): Promise<ResultadoDaBusca[]> {
  return (await projetosVisiveis(p, quem))
    .filter((r) => contem(r.codigo, termo) || contem(r.titulo, termo))
    .slice(0, MAX_RESULTADOS_POR_APP)
    .map((r) => ({ app: 'projetos', tipo: 'Projeto', titulo: r.titulo, apoio: `${r.codigo} · ${NOME_ETAPA[r.etapa]}`, href: `/projetos/${r.id}` }));
}
