/**
 * Resultado por plano de contas (#396). Só leitura: soma `Realizado` e a Previsão aprovada pelo Grupo de Contas e
 * pelo Item, por Área e Serviço. Reaproveita o carregamento do Painel de execução (mesmo escopo, mesmo previsto).
 * O filtro de escopo vem ANTES de somar. Sem auditoria de leitura (só totais, sem dado pessoal).
 */
import type { Autorizador } from '@/nucleo/acesso/autorizador';
import { lerTabelas, type Dados } from '@/nucleo/dados/tabela';
import { Servicos } from '@/nucleo/estrutura/tabelas';
import { Fontes, GruposGasto, ItensContabeis } from '../dados/tabelas';
import { GRUPO_FOLHA_AUTOMATICA, NOME_FOLHA_AUTOMATICA } from './folha-no-plano';
import { somar } from '../dominio/execucao';
import { montarLinhas, type ColunaPlano, type Fato, type LinhaPlano, type NomesPlano } from '../dominio/resultado-plano';
import { anoPedido, carregar, folhaDoPainel, type FolhaNoPainel, mesesInformados, type NivelExecucao } from './execucao';

export interface FiltroResultado {
  ano?: number;
  /** AAAA-MM; padrão janeiro. */
  de?: string | null;
  /** AAAA-MM; padrão o último mês com realizado. */
  ate?: string | null;
  origem?: 'publica' | 'propria' | null;
  uso?: 'livre' | 'restrita' | null;
}

export class ErroPeriodo extends Error {}

export interface ResultadoPlano {
  ano: number;
  anos: number[];
  nivel: NivelExecucao;
  previsaoAprovada: boolean;
  temRealizado: boolean;
  /** Meses (AAAA-MM) do intervalo pedido e os que de fato contam (os informados). */
  meses: string[];
  contam: string[];
  de: string | null;
  ate: string | null;
  colunas: ColunaPlano[];
  linhas: LinhaPlano[];
  /** Total do Painel de execução para conferência: despesas e receitas realizadas. */
  totais: { despesa: number; receita: number | null };
  podeInformar: boolean;
  /** Folha prevista nos painéis (#403). */
  folha: FolhaNoPainel | null;
  avisoFolha: string | null;
  podeEscolherFolha: boolean;
}

const mesDoAno = (m: string | null | undefined, ano: number) => (m && /^\d{4}-\d{2}$/.test(m) && m.startsWith(`${ano}-`) && Number(m.slice(5)) >= 1 && Number(m.slice(5)) <= 12 ? m : null);

export async function lerResultadoPorPlano(p: Dados, quem: Autorizador, filtro: FiltroResultado = {}): Promise<ResultadoPlano> {
  const ano = anoPedido(filtro.ano);
  const b = await carregar(p, quem, ano);
  const informados = [...mesesInformados(b.visiveis, ano)].sort();
  const de = mesDoAno(filtro.de, ano) ?? `${ano}-01`;
  const ate = mesDoAno(filtro.ate, ano) ?? (informados.length ? informados[informados.length - 1] : `${ano}-12`);
  if (ate < de) throw new ErroPeriodo('O mês final precisa ser igual ou depois do inicial');
  const meses: string[] = [];
  for (let i = Number(de.slice(5)); i <= Number(ate.slice(5)); i++) meses.push(`${ano}-${String(i).padStart(2, '0')}`);
  const contam = meses.filter((m) => informados.includes(m));
  const contamSet = new Set(contam);

  const [grupos, itens, fontes, servicos] = await lerTabelas(p, [GruposGasto, ItensContabeis, Fontes, Servicos] as const);
  void fontes;
  const nomes: NomesPlano = {
    grupo: new Map([...grupos.todos().map((g) => [g.id, { nome: g.nome, ativo: g.ativo !== false }] as [string, { nome: string; ativo: boolean }]), [GRUPO_FOLHA_AUTOMATICA, { nome: NOME_FOLHA_AUTOMATICA, ativo: true }]]),
    item: new Map(itens.todos().map((i) => [i.id, { nome: i.nome, ativo: i.ativo !== false }])),
    fonte: b.fonteNome,
    servico: new Map(servicos.todos().map((s) => [s.codigo, s.nome])),
  };

  const fonteOk = (id: string) => {
    if (filtro.origem && b.fonteNatureza.get(id) !== filtro.origem) return false;
    if (filtro.uso && b.fonteUso.get(id) !== filtro.uso) return false;
    return true;
  };
  const centavos = (v: number) => Math.round(v * 100);
  const fatos: Fato[] = [];
  for (const r of b.visiveis) {
    if (r.ano !== ano || !contamSet.has(r.mes) || !fonteOk(r.fonte_id)) continue;
    fatos.push({
      medida: 'realizado', tipo: r.tipo, servico: r.tipo === 'despesa' ? r.servico : null, area: r.tipo === 'despesa' ? b.areaDe(r.servico) : '',
      grupoId: r.tipo === 'despesa' ? r.grupo_id : null, itemId: r.tipo === 'despesa' ? (r.item_id ?? null) : null, fonteId: r.fonte_id, centavos: centavos(r.valor),
    });
  }
  if (b.previsaoAprovada) {
    for (const x of b.previsto) {
      if (!fonteOk(x.fonteId)) continue;
      const valor = contam.reduce((s, m) => s + centavos(x.meses[Number(m.slice(5)) - 1] ?? 0), 0);
      fatos.push({ medida: 'previsto', tipo: x.tipo, servico: x.servico, area: x.tipo === 'despesa' ? b.areaDe(x.servico) : '', grupoId: x.grupoId, itemId: x.itemId, fonteId: x.fonteId, centavos: valor, ...(x.origem ? { origem: x.origem } : {}) });
    }
  }
  const comReceita = b.nivel !== 'escopo';
  const { linhas, colunas } = montarLinhas(fatos, nomes, { temPrevisto: b.previsaoAprovada, comServicos: b.nivel !== 'totais', comReceita });
  const soma = (tipo: 'despesa' | 'receita') => somar(fatos.filter((f) => f.medida === 'realizado' && f.tipo === tipo).map((f) => f.centavos / 100));
  return {
    ano, anos: b.anos, nivel: b.nivel, previsaoAprovada: b.previsaoAprovada, temRealizado: informados.length > 0,
    meses, contam, de, ate, colunas, linhas,
    totais: { despesa: soma('despesa'), receita: comReceita ? soma('receita') : null },
    podeInformar: quem.temPermissao('orcamento.realizado.editar'),
    folha: folhaDoPainel(b),
    avisoFolha: b.avisoFolha,
    podeEscolherFolha: quem.temPermissao('orcamento.previsao.editar'),
  };
}
