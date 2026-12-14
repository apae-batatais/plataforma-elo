/**
 * Leitura genérica de planilha .xlsx e sugestão de colunas pelos títulos (ADR-047).
 * Regras puras e sem gravação: quem usa decide o que fazer com as linhas.
 * O Orçamento tem um motor próprio e parecido; este é o do Núcleo.
 */
import { ErroValidacao } from '@/nucleo/acesso/gestao';

export type CelulaImportada = string | number | boolean | Date | null | undefined;
export interface AbaImportada {
  nome: string;
  linhas: CelulaImportada[][];
}

/** Um campo que o cadastro oferece (o "PARA" do DE-PARA) e os títulos que o Elo reconhece. */
export interface CampoDePara<C extends string = string> {
  chave: C;
  rotulo: string;
  obrigatorio?: boolean;
  /** Já normalizados com `normalizar`. */
  sinonimos: string[];
}

export interface AbaResumida {
  nome: string;
  /** Primeiras linhas, como texto (até 15 linhas e 80 colunas). */
  linhas: string[][];
  totalLinhas: number;
  /** Linha provável do cabeçalho (de 1 em diante). */
  cabecalhoSugerido: number;
}

export const LINHAS_INICIAIS = 15;

/** Minúsculas, sem acento e sem pontuação, para comparar títulos. */
export const normalizar = (t: unknown) =>
  String(t ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[º°ª.:/()\-_%#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Converte o arquivo .xlsx em abas de células (resultado de fórmula; erro de fórmula vira vazio). */
export async function lerXlsx(conteudo: ArrayBuffer): Promise<AbaImportada[]> {
  const ExcelJS = (await import('exceljs')).default;
  const livro = new ExcelJS.Workbook();
  try {
    await livro.xlsx.load(conteudo);
  } catch {
    throw new ErroValidacao('Não consegui abrir o arquivo. Envie a planilha no formato Excel (.xlsx).');
  }
  return livro.worksheets.map((aba) => {
    const linhas: CelulaImportada[][] = [];
    aba.eachRow({ includeEmpty: true }, (linha, n) => {
      const valores: CelulaImportada[] = [];
      linha.eachCell({ includeEmpty: true }, (celula, col) => {
        const v = celula.value as unknown;
        let valor: CelulaImportada;
        if (v && typeof v === 'object' && !(v instanceof Date)) {
          const o = v as { result?: unknown; richText?: { text: string }[]; text?: string };
          if ('result' in o) valor = (o.result ?? null) as CelulaImportada;
          else if (o.richText) valor = o.richText.map((r) => r.text).join('');
          else if (o.text) valor = o.text;
          else valor = null;
        } else valor = v as CelulaImportada;
        if (typeof valor === 'object' && valor !== null && !(valor instanceof Date)) valor = null; // #REF! e afins
        valores[col - 1] = valor;
      });
      linhas[n - 1] = valores;
    });
    return { nome: aba.name, linhas: Array.from(linhas, (l) => l ?? []) };
  });
}

/** Texto de uma célula para mostrar na tela. */
export const textoDe = (v: CelulaImportada) =>
  v instanceof Date ? (Number.isNaN(v.getTime()) ? '' : v.toISOString().slice(0, 10).split('-').reverse().join('/')) : String(v ?? '').trim();

/** A linha (de 1 em diante) com mais títulos conhecidos entre as primeiras; senão, a primeira com 3+ textos. */
export function sugerirCabecalho(linhas: CelulaImportada[][], campos: CampoDePara[]): number {
  const conhecidos = new Set(campos.flatMap((c) => c.sinonimos));
  let melhor = -1;
  let pontos = 0;
  linhas.slice(0, LINHAS_INICIAIS).forEach((l, i) => {
    const n = l.filter((c) => conhecidos.has(normalizar(c))).length;
    if (n > pontos) [melhor, pontos] = [i, n];
  });
  if (melhor >= 0 && pontos >= 1) return melhor + 1;
  const primeira = linhas.slice(0, LINHAS_INICIAIS).findIndex((l) => l.filter((c) => typeof c === 'string' && c.trim()).length >= 3);
  return primeira >= 0 ? primeira + 1 : 1;
}

/** Sugere a coluna de cada campo pelo título; uma coluna não vale para dois campos. */
export function sugerirColunas<C extends string>(cabecalho: CelulaImportada[], campos: CampoDePara<C>[]): Partial<Record<C, number>> {
  const cab = cabecalho.map(normalizar);
  const usadas = new Set<number>();
  const r: Partial<Record<C, number>> = {};
  for (const c of campos) {
    const j = cab.findIndex((t, i) => t !== '' && !usadas.has(i) && c.sinonimos.includes(t));
    if (j >= 0) {
      r[c.chave] = j;
      usadas.add(j);
    }
  }
  return r;
}

export function resumirAbas(abas: AbaImportada[], campos: CampoDePara[]): AbaResumida[] {
  return abas.map((a) => ({
    nome: a.nome,
    linhas: a.linhas.slice(0, LINHAS_INICIAIS).map((l) => Array.from({ length: Math.min(l.length, 80) }, (_, j) => textoDe(l[j]).slice(0, 60))),
    totalLinhas: a.linhas.length,
    cabecalhoSugerido: sugerirCabecalho(a.linhas, campos),
  }));
}

export interface MapeamentoPlanilha<C extends string = string> {
  aba: string;
  /** Linha do cabeçalho, contando de 1 como na planilha. */
  cabecalho: number;
  /** Campo → índice da coluna (0 = coluna A). */
  colunas: Partial<Record<C, number>>;
}

/** Aba com mais campos reconhecidos, o cabeçalho e as colunas sugeridas. Null se o arquivo não tem abas. */
export function mapeamentoSugerido<C extends string>(abas: AbaImportada[], campos: CampoDePara<C>[]): MapeamentoPlanilha<C> | null {
  const pontuar = (a: AbaImportada) => {
    const cab = sugerirCabecalho(a.linhas, campos);
    const colunas = sugerirColunas(a.linhas[cab - 1] ?? [], campos);
    return { a, cab, colunas, n: Object.keys(colunas).length };
  };
  const melhor = abas.map(pontuar).sort((x, y) => y.n - x.n)[0];
  return melhor ? { aba: melhor.a.nome, cabecalho: melhor.cab, colunas: melhor.colunas } : null;
}

/** Linhas de dados abaixo do cabeçalho, com o número da linha na planilha; ignora linhas sem nenhuma célula preenchida. */
export function linhasDeDados(aba: AbaImportada, cabecalho: number): { linha: number; celulas: CelulaImportada[] }[] {
  const r: { linha: number; celulas: CelulaImportada[] }[] = [];
  aba.linhas.slice(cabecalho).forEach((celulas, i) => {
    if (celulas.some((c) => textoDe(c) !== '')) r.push({ linha: cabecalho + i + 1, celulas });
  });
  return r;
}
