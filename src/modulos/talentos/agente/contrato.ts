/**
 * Agente de preenchimento do currículo (T4, ADR-044).
 *
 * Contrato `AgentePreenchimento` com duas implementações: serviço de IA de texto da Anthropic (Claude) e
 * memória (demonstração e testes: nada sai de verdade). O agente só organiza o que o candidato falou,
 * digitou ou enviou em um arquivo; devolve um rascunho que o candidato revisa antes de salvar.
 * Nunca recebe respostas de fit cultural, aderência, CPF nem endereço.
 */
import { LIMITES, NIVEIS, SITUACOES_FORMACAO, type ExperienciaEntrada, type FormacaoEntrada } from '../dominio/regras';

export class ErroAgente extends Error {}

/** O que o agente recebe: texto livre (digitado ou falado) ou um arquivo pronto. */
export type EntradaDoAgente = { texto: string } | { arquivo: { tipo: 'pdf' | 'docx'; dados: Uint8Array } };

export interface RascunhoDoCurriculo {
  resumo: string;
  telefone: string;
  cidade: string;
  formacoes: FormacaoEntrada[];
  experiencias: ExperienciaEntrada[];
}

export interface AgentePreenchimento {
  organizar(entrada: EntradaDoAgente): Promise<RascunhoDoCurriculo>;
}

const cortar = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Aceita "2020-05-17", "2020-05" e "2020"; qualquer outra coisa vira vazio (o candidato completa). */
export function dataDoAgente(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(v.trim());
  if (!m) return null;
  const mes = Number(m[2] ?? '1');
  const dia = Number(m[3] ?? '1');
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  const iso = `${m[1]}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  return new Date(`${iso}T00:00:00Z`).toISOString().slice(0, 10) === iso ? iso : null;
}

/** A resposta de um serviço externo nunca é confiável: só entram campos, tamanhos e valores que o formulário aceita. */
export function sanearRascunho(bruto: unknown): RascunhoDoCurriculo {
  const o = (bruto && typeof bruto === 'object' ? bruto : {}) as Record<string, unknown>;
  const lista = (v: unknown) => (Array.isArray(v) ? v.slice(0, LIMITES.itensPorLista) : []).filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
  const formacoes = lista(o.formacoes)
    .map((f) => ({
      curso: cortar(f.curso, 120),
      instituicao_ensino: cortar(f.instituicao_ensino, 120),
      nivel: (NIVEIS as readonly string[]).includes(String(f.nivel)) ? (f.nivel as FormacaoEntrada['nivel']) : 'graduacao',
      situacao: (SITUACOES_FORMACAO as readonly string[]).includes(String(f.situacao)) ? (f.situacao as FormacaoEntrada['situacao']) : 'concluido',
      inicio: dataDoAgente(f.inicio),
      fim: dataDoAgente(f.fim),
    }))
    .filter((f) => f.curso);
  const experiencias = lista(o.experiencias)
    .map((x) => ({
      empresa: cortar(x.empresa, 120),
      cargo: cortar(x.cargo, 120),
      atividades: cortar(x.atividades, 2000),
      inicio: dataDoAgente(x.inicio),
      fim: dataDoAgente(x.fim),
    }))
    .filter((x) => x.empresa || x.cargo);
  return { resumo: cortar(o.resumo, 2000), telefone: cortar(o.telefone, 40), cidade: cortar(o.cidade, 80), formacoes, experiencias };
}

/** Demonstração e testes: organiza de forma simples e previsível (o texto vira o resumo; telefone por padrão). */
export class AgenteMemoria implements AgentePreenchimento {
  readonly chamadas: EntradaDoAgente[] = [];
  falhar = false;
  async organizar(entrada: EntradaDoAgente): Promise<RascunhoDoCurriculo> {
    this.chamadas.push(entrada);
    if (this.falhar) throw new ErroAgente('serviço indisponível');
    if ('arquivo' in entrada) {
      return sanearRascunho({ resumo: 'Resumo lido do arquivo (demonstração).', formacoes: [{ curso: 'Curso lido do arquivo', instituicao_ensino: 'Escola de exemplo', nivel: 'medio', situacao: 'concluido' }], experiencias: [{ empresa: 'Empresa de exemplo', cargo: 'Cargo de exemplo', atividades: 'Atividades lidas do arquivo.' }] });
    }
    const telefone = /\(?\d{2}\)?\s?9?\d{4}-?\d{4}/.exec(entrada.texto)?.[0] ?? '';
    return sanearRascunho({ resumo: entrada.texto, telefone });
  }
}
