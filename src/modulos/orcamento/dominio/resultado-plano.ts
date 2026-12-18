/**
 * Regras puras do "Resultado por plano de contas" (#396). Nada aqui lê ou grava dados.
 * Soma em centavos (inteiros); cada célula é arredondada uma vez, ao virar reais.
 */

export const CHAVE_GERAL = 'geral';
export const SEM_GRUPO = 'Sem grupo';
export const SEM_ITEM = 'Sem item contábil';

/** Um valor previsto ou realizado, já filtrado pelo que a pessoa pode ver, pelo período e pela fonte. */
export interface Fato {
  medida: 'previsto' | 'realizado';
  tipo: 'despesa' | 'receita';
  /** Código do serviço; null = despesa "Comum". */
  servico: string | null;
  area: string;
  grupoId: string | null;
  itemId: string | null;
  fonteId: string;
  centavos: number;
  /** Previsto que vem da folha (#403). */
  origem?: 'folha';
}

export interface ColunaPlano {
  chave: string;
  rotulo: string;
  tipo: 'servico' | 'area' | 'geral';
  /** Nome da Área a que a coluna pertence (a do Total da Área é ela mesma). */
  area: string;
}

export interface CelulaPlano {
  realizado: number;
  /** null = sem previsto (nunca 0% nem infinito). */
  previsto: number | null;
  /** Realizado ÷ previsto em %, uma casa; null sem previsto. */
  execucao: number | null;
}

export interface LinhaPlano {
  id: string;
  rotulo: string;
  tipo: 'bloco' | 'grupo' | 'item' | 'fonte' | 'resultado';
  /** Id da linha-mãe (grupo do item, bloco do grupo ou da fonte). */
  pai: string | null;
  encerrado: boolean;
  /** Previsto da folha incluído nesta linha (#403), em reais; ausente quando não há. */
  incluiFolha?: number;
  celulas: Record<string, CelulaPlano | null>;
}

export interface NomesPlano {
  grupo: Map<string, { nome: string; ativo: boolean }>;
  item: Map<string, { nome: string; ativo: boolean }>;
  fonte: Map<string, string>;
  /** Serviços: código → nome. */
  servico: Map<string, string>;
}

const emReais = (c: number) => c / 100;
const porNome = (a: string, b: string) => a.localeCompare(b, 'pt-BR');

export function execucaoPlano(realizado: number, previsto: number | null): number | null {
  if (!previsto) return null;
  return Math.round((realizado / previsto) * 1000) / 10;
}

function celula(realizadoC: number, previstoC: number, temPrevisto: boolean): CelulaPlano | null {
  if (!realizadoC && !previstoC) return null;
  const realizado = emReais(realizadoC);
  const previsto = temPrevisto && previstoC ? emReais(previstoC) : null;
  return { realizado, previsto, execucao: execucaoPlano(realizado, previsto) };
}

/** Colunas: por Área (Serviços dentro, depois o Total da Área) e, no fim, o Total geral. */
export function colunasDoPlano(fatos: Fato[], nomes: NomesPlano, comServicos: boolean): ColunaPlano[] {
  const geral: ColunaPlano = { chave: CHAVE_GERAL, rotulo: 'Total geral', tipo: 'geral', area: '' };
  if (!comServicos) return [geral];
  const porArea = new Map<string, Map<string, string>>();
  for (const f of fatos) {
    if (f.tipo !== 'despesa') continue;
    const servicos = porArea.get(f.area) ?? new Map<string, string>();
    const codigo = f.servico ?? '';
    servicos.set(codigo, f.servico ? (nomes.servico.get(f.servico) ?? f.servico) : 'Comum');
    porArea.set(f.area, servicos);
  }
  const colunas: ColunaPlano[] = [];
  const areas = [...porArea.keys()].sort((a, b) => (a === 'Sem área' ? 1 : b === 'Sem área' ? -1 : porNome(a, b)));
  for (const area of areas) {
    const servicos = [...porArea.get(area)!.entries()].sort((a, b) => (a[0] === '' ? 1 : b[0] === '' ? -1 : porNome(a[1], b[1])));
    for (const [codigo, nome] of servicos) colunas.push({ chave: `s:${codigo}`, rotulo: nome, tipo: 'servico', area });
    colunas.push({ chave: `a:${area}`, rotulo: `Total ${area}`, tipo: 'area', area });
  }
  colunas.push(geral);
  return colunas;
}

type Soma = { r: number; p: number };

/**
 * Monta as linhas: Despesas (Grupo → Item), Receitas (uma linha por Fonte, só no Total geral) e Resultado.
 * `receitas` e `resultado` ficam de fora quando a pessoa não vê receita (Coordenação).
 */
export function montarLinhas(
  fatos: Fato[],
  nomes: NomesPlano,
  opcoes: { temPrevisto: boolean; comServicos: boolean; comReceita: boolean },
): { linhas: LinhaPlano[]; colunas: ColunaPlano[] } {
  const { temPrevisto, comServicos, comReceita } = opcoes;
  const colunas = colunasDoPlano(fatos, nomes, comServicos);
  const chavesDe = (f: Fato) => [CHAVE_GERAL, ...(comServicos ? [`s:${f.servico ?? ''}`, `a:${f.area}`] : [])];

  // Soma por linha → coluna.
  const soma = (mapa: Map<string, Map<string, Soma>>, linha: string, chaves: string[], f: Fato) => {
    const cols = mapa.get(linha) ?? new Map<string, Soma>();
    for (const c of chaves) {
      const s = cols.get(c) ?? { r: 0, p: 0 };
      if (f.medida === 'realizado') s.r += f.centavos;
      else s.p += f.centavos;
      cols.set(c, s);
    }
    mapa.set(linha, cols);
  };
  const paraCelulas = (cols: Map<string, Soma> | undefined) => {
    const out: Record<string, CelulaPlano | null> = {};
    for (const c of colunas) {
      const s = cols?.get(c.chave);
      out[c.chave] = s ? celula(s.r, s.p, temPrevisto) : null;
    }
    return out;
  };

  const despesas = fatos.filter((f) => f.tipo === 'despesa');
  const porGrupo = new Map<string, Map<string, Soma>>();
  const porItem = new Map<string, Map<string, Soma>>();
  const itensDoGrupo = new Map<string, Set<string>>();
  const folhaGrupo = new Map<string, number>();
  const folhaItem = new Map<string, number>();
  for (const f of despesas) {
    if (f.origem === 'folha' && f.medida === 'previsto') {
      const g0 = f.grupoId ?? '';
      folhaGrupo.set(g0, (folhaGrupo.get(g0) ?? 0) + f.centavos);
      folhaItem.set(`${g0}|${f.itemId ?? ''}`, (folhaItem.get(`${g0}|${f.itemId ?? ''}`) ?? 0) + f.centavos);
    }
    const g = f.grupoId ?? '';
    const i = f.itemId ?? '';
    soma(porGrupo, g, chavesDe(f), f);
    soma(porItem, `${g}|${i}`, chavesDe(f), f);
    const conj = itensDoGrupo.get(g) ?? new Set<string>();
    conj.add(i);
    itensDoGrupo.set(g, conj);
  }

  const linhas: LinhaPlano[] = [];
  const idDespesas = 'bloco:despesas';
  const totalDespesas = new Map<string, Soma>();
  for (const f of despesas) for (const c of chavesDe(f)) {
    const s = totalDespesas.get(c) ?? { r: 0, p: 0 };
    if (f.medida === 'realizado') s.r += f.centavos;
    else s.p += f.centavos;
    totalDespesas.set(c, s);
  }
  linhas.push({ id: idDespesas, rotulo: 'Despesas', tipo: 'bloco', pai: null, encerrado: false, celulas: paraCelulas(totalDespesas) });

  const nomeGrupo = (g: string) => (g ? (nomes.grupo.get(g)?.nome ?? '?') : SEM_GRUPO);
  const grupos = [...itensDoGrupo.keys()].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : porNome(nomeGrupo(a), nomeGrupo(b))));
  for (const g of grupos) {
    const idG = `grupo:${g}`;
    linhas.push({ id: idG, rotulo: nomeGrupo(g), tipo: 'grupo', pai: idDespesas, encerrado: !!g && nomes.grupo.get(g)?.ativo === false, ...(folhaGrupo.get(g) ? { incluiFolha: emReais(folhaGrupo.get(g)!) } : {}), celulas: paraCelulas(porGrupo.get(g)) });
    const itens = [...itensDoGrupo.get(g)!].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : porNome(nomes.item.get(a)?.nome ?? '?', nomes.item.get(b)?.nome ?? '?')));
    for (const i of itens) {
      linhas.push({
        id: `item:${g}|${i}`,
        rotulo: i ? (nomes.item.get(i)?.nome ?? '?') : SEM_ITEM,
        tipo: 'item',
        pai: idG,
        encerrado: !!i && nomes.item.get(i)?.ativo === false,
        ...(folhaItem.get(`${g}|${i}`) ? { incluiFolha: emReais(folhaItem.get(`${g}|${i}`)!) } : {}),
        celulas: paraCelulas(porItem.get(`${g}|${i}`)),
      });
    }
  }

  if (comReceita) {
    const receitas = fatos.filter((f) => f.tipo === 'receita');
    const porFonte = new Map<string, Map<string, Soma>>();
    const totalReceitas = new Map<string, Soma>();
    for (const f of receitas) {
      soma(porFonte, f.fonteId, [CHAVE_GERAL], f);
      soma(new Map([['t', totalReceitas]]), 't', [CHAVE_GERAL], f);
    }
    const idReceitas = 'bloco:receitas';
    linhas.push({ id: idReceitas, rotulo: 'Receitas', tipo: 'bloco', pai: null, encerrado: false, celulas: paraCelulas(totalReceitas) });
    for (const fonte of [...porFonte.keys()].sort((a, b) => porNome(nomes.fonte.get(a) ?? '?', nomes.fonte.get(b) ?? '?'))) {
      linhas.push({ id: `fonte:${fonte}`, rotulo: nomes.fonte.get(fonte) ?? '?', tipo: 'fonte', pai: idReceitas, encerrado: false, celulas: paraCelulas(porFonte.get(fonte)) });
    }
    // Resultado = Receitas − Despesas, só no Total geral; previsto vazio se faltar um dos lados.
    const d = totalDespesas.get(CHAVE_GERAL) ?? { r: 0, p: 0 };
    const r = totalReceitas.get(CHAVE_GERAL) ?? { r: 0, p: 0 };
    const prevOk = temPrevisto && d.p !== 0 && r.p !== 0;
    const realizado = emReais(r.r - d.r);
    const previsto = prevOk ? emReais(r.p - d.p) : null;
    const celulas: Record<string, CelulaPlano | null> = Object.fromEntries(colunas.map((c) => [c.chave, null]));
    if (r.r || d.r || r.p || d.p) celulas[CHAVE_GERAL] = { realizado, previsto, execucao: execucaoPlano(realizado, previsto) };
    linhas.push({ id: 'resultado', rotulo: 'Resultado', tipo: 'resultado', pai: null, encerrado: false, celulas });
  }
  return { linhas, colunas };
}
