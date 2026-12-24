/**
 * Indicadores gerenciais da tela principal (ADR-055): tempo até o atendimento completo das requisições e
 * execução orçamentária. Cada bloco só é lido por quem já tem a permissão no app de origem; sem permissão
 * o resultado é `null` e o cartão não aparece. Falha ao ler um bloco vira `erro`, sem derrubar o outro.
 */
import { lerPainelExecucao } from '@/modulos/orcamento';
import { tempoDeAtendimento } from '@/modulos/requisicoes';
import type { Autorizador } from '@/nucleo/acesso/autorizador';
import type { Dados } from '@/nucleo/dados/tabela';

export type Bloco<T> = { estado: 'ok'; dado: T } | { estado: 'erro' } | null;

export interface TempoNoInicio {
  total: number;
  mediaHoras: number | null;
  referenciaHoras: number | null;
  pct: number | null;
  dentroDoCombinado: boolean | null;
}

export interface ExecucaoNoInicio {
  ano: number;
  /** Último mês contado no período (AAAA-MM), para o título. */
  ate: string | null;
  /** `escopo` = Coordenação: só a despesa dos seus serviços. */
  nivel: 'completo' | 'escopo';
  previsaoAprovada: boolean;
  /** `execucao` é null sem Previsão aprovada ou sem previsto (mostra "—", nunca 0%). */
  medidas: { id: 'despesa' | 'receita'; nome: string; execucao: number | null }[];
}

export interface IndicadoresGerenciais {
  tempo: Bloco<TempoNoInicio>;
  execucao: Bloco<ExecucaoNoInicio>;
}

async function proteger<T>(f: () => Promise<T>): Promise<Bloco<T>> {
  try {
    return { estado: 'ok', dado: await f() };
  } catch {
    return { estado: 'erro' };
  }
}

export async function lerIndicadoresGerenciais(
  p: Dados,
  quem: Autorizador,
  opcoes: { agora?: Date; desligados?: ReadonlySet<string> } = {},
): Promise<IndicadoresGerenciais> {
  const ligado = (id: string) => !opcoes.desligados?.has(id);
  const veTempo = ligado('requisicoes') && quem.temPermissaoAlgumEscopo('requisicoes.painel');
  const veExecucao = ligado('orcamento') && quem.temPermissaoAlgumEscopo('orcamento.execucao.ver');
  const [tempo, execucao] = await Promise.all([
    veTempo
      ? proteger<TempoNoInicio>(async () => {
          const t = await tempoDeAtendimento(p, quem, { agora: opcoes.agora });
          return { total: t.total, mediaHoras: t.mediaHoras, referenciaHoras: t.referenciaHoras, pct: t.pct, dentroDoCombinado: t.dentroDoCombinado };
        })
      : null,
    veExecucao
      ? proteger<ExecucaoNoInicio>(async () => {
          const r = await lerPainelExecucao(p, quem, { ano: opcoes.agora?.getUTCFullYear() });
          const nivel = r.nivel === 'completo' ? 'completo' : 'escopo';
          // A receita não é lida nem enviada à tela no nível de escopo (regra 10).
          const medidas: ExecucaoNoInicio['medidas'] = [{ id: 'despesa', nome: nivel === 'escopo' ? 'Despesa dos seus serviços' : 'Despesa', execucao: r.despesa.execucao }];
          if (nivel === 'completo' && r.receita) medidas.push({ id: 'receita', nome: 'Receita', execucao: r.receita.execucao });
          const ate = r.periodo.contam.length > 0 ? r.periodo.contam[r.periodo.contam.length - 1] : null;
          return { ano: r.ano, ate, nivel, previsaoAprovada: r.previsaoAprovada, medidas };
        })
      : null,
  ]);
  return { tempo, execucao };
}
