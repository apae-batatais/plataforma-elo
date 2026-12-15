/** Leitura do arquivo .xlsx em abas de células (só no servidor; `exceljs` é carregado sob demanda). */
import { ErroValidacao } from '@/nucleo/acesso/gestao';
import type { AbaImportada, CelulaImportada } from './planilha';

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
