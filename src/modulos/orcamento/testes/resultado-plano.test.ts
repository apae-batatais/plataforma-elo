/** Resultado por plano de contas (#396). Só dados FICTÍCIOS, anos fixos no passado. */
import { beforeEach, describe, expect, it } from 'vitest';
import { Autorizador, ErroPermissao } from '@/nucleo/acesso/autorizador';
import { armazenamentoOrcamentoNoBanco } from './apoio-banco';
import { inserirRegistros, lerTabelas, type Dados } from '@/nucleo/dados/tabela';
import { popularDadosFicticios } from '@/nucleo/estrutura/dados-ficticios';
import { prepararEstrutura } from '@/nucleo/estrutura/preparar';
import { Atribuicoes, PerfilPermissoes, Servicos, Usuarios } from '@/nucleo/estrutura/tabelas';
import { lerPainelExecucao } from '../aplicacao/execucao';
import { ErroPeriodo, lerResultadoPorPlano } from '../aplicacao/resultado-plano';
import { Despesas, Exercicios, Fontes, GruposGasto, ItensContabeis, Realizado, TABELAS_ORCAMENTO } from '../dados/tabelas';
import { manifesto } from '../manifesto';

let p: Dados;
const HOJE = '2025-12-31';
let ids: { g: string; termo: string; livre: string };

async function como(email: string) {
  const [usuarios, atribuicoes, perfilPermissoes, servicos] = await lerTabelas(p, [Usuarios, Atribuicoes, PerfilPermissoes, Servicos] as const);
  return new Autorizador(email, { usuarios: usuarios.ativos(), atribuicoes: atribuicoes.ativos(), perfilPermissoes: perfilPermissoes.ativos(), servicos: servicos.todos() });
}

type L = { ano: number; mes: number; tipo: 'despesa' | 'receita'; servico?: string | null; fonte: string; natureza: string; valor: number; nr?: boolean; termo?: string | null };
async function gravar(linhas: L[]) {
  const [t] = await lerTabelas(p, [Realizado] as const);
  await inserirRegistros(
    p,
    t,
    linhas.map((l) => ({
      ano: l.ano,
      mes: `${l.ano}-${String(l.mes).padStart(2, '0')}`,
      tipo: l.tipo,
      servico: l.tipo === 'despesa' ? ('servico' in l ? l.servico : 'escola') : null,
      grupo_id: l.tipo === 'despesa' ? ids.g : null,
      fonte_id: l.fonte,
      natureza: l.natureza,
      valor: l.valor,
      nao_recorrente: !!l.nr,
      motivo_nao_recorrente: l.nr ? 'motivo (teste)' : null,
      observacao: null,
      fonte_termo_id: l.termo ?? null,
    })) as never,
    { email: 'teste' },
  );
}
const desp = (mes: number, valor: number, extra: Partial<L> = {}): L => ({ ano: 2025, mes, tipo: 'despesa', fonte: ids.livre, natureza: 'custeio', valor, ...extra });
const rec = (mes: number, valor: number, extra: Partial<L> = {}): L => ({ ano: 2025, mes, tipo: 'receita', fonte: ids.livre, natureza: 'receita_comum', valor, ...extra });

async function aprovarPrevisao(valorMes = 1000) {
  const [ex, d] = await lerTabelas(p, [Exercicios, Despesas] as const);
  await inserirRegistros(p, ex, [{ ano: 2025, situacao: 'aprovado', aprovado_em: '2025-01-01', aprovado_por: 'x' }], { email: 'teste' });
  const meses = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`m${i + 1}`, valorMes]));
  const base = { ano: 2025, grupo_id: ids.g, fonte_id: ids.livre, quantidade: 1, ocorrencias: 12, valor_unitario: valorMes, distribuicao: 'igual' as const, situacao: 'aceito' as const, observacao: null };
  await inserirRegistros(p, d, [{ ...base, servico: 'escola', descricao: 'Item escola', ...meses }, { ...base, servico: 'ur', descricao: 'Item UR', ...meses }] as never, { email: 'teste' });
}

beforeEach(async () => {
  p = { armazenamento: await armazenamentoOrcamentoNoBanco() };
  await prepararEstrutura(p, {
    tabelas: [...TABELAS_ORCAMENTO] as never,
    perfis: manifesto.perfis,
    permissoes: Object.entries(manifesto.permissoesPorPerfil).flatMap(([perfil, l]) => l.map((permissao) => ({ perfil, permissao }))),
  });
  await popularDadosFicticios(p);
  const [grupos, fontes] = await lerTabelas(p, [GruposGasto, Fontes] as const);
  const [g] = await inserirRegistros(p, grupos, [{ nome: 'Material (teste)', rh: false }], { email: 'teste' });
  const [termo, livre] = await inserirRegistros(p, fontes, [{ nome: 'Termo (teste)', natureza: 'publica', uso: 'restrita' }, { nome: 'Doações (teste)', natureza: 'propria', uso: 'livre' }], { email: 'teste' });
  ids = { g: g.id, termo: termo.id, livre: livre.id };
});


const col = (r: Awaited<ReturnType<typeof lerResultadoPorPlano>>, id: string, chave = 'geral') => r.linhas.find((l) => l.id === id)?.celulas[chave] ?? null;

describe('Resultado por plano de contas', () => {
  it('total = Painel de execução; grupo = soma dos itens; sem item e sem grupo não somem', async () => {
    await aprovarPrevisao(1000);
    const [it] = await lerTabelas(p, [ItensContabeis] as const);
    const [i1] = await inserirRegistros(p, it, [{ grupo_id: ids.g, nome: 'Papel (teste)' }] as never, { email: 'teste' });
    const [t] = await lerTabelas(p, [Realizado] as const);
    await inserirRegistros(p, t, [{ ano: 2025, mes: '2025-01', tipo: 'despesa', servico: 'escola', grupo_id: ids.g, item_id: i1.id, fonte_id: ids.livre, natureza: 'custeio', valor: 100.33, nao_recorrente: false }] as never, { email: 'teste' });
    await gravar([desp(1, 50.1), desp(1, 20, { servico: 'ur' }), rec(1, 900)]);
    const f = await como('financeiro@exemplo.local');
    const r = await lerResultadoPorPlano(p, f, { ano: 2025 });
    const painel = await lerPainelExecucao(p, f, { ano: 2025 }, HOJE);
    expect(r.totais.despesa).toBe(painel.despesa.realizado);
    expect(col(r, 'bloco:despesas')?.previsto).toBe(painel.despesa.previsto);
    expect(col(r, `grupo:${ids.g}`)?.realizado).toBe(170.43);
    expect(col(r, `item:${ids.g}|${i1.id}`)?.realizado).toBe(100.33);
    expect(col(r, `item:${ids.g}|`)?.realizado).toBe(70.1);
    expect(r.linhas.find((l) => l.id === `item:${ids.g}|`)?.rotulo).toBe('Sem item contábil');
    expect(col(r, 'bloco:receitas')?.realizado).toBe(900);
    expect(col(r, 'resultado')?.realizado).toBe(729.57);
    // Receita e Resultado só no Total geral.
    expect(r.colunas.filter((c) => c.tipo !== 'geral').every((c) => col(r, 'resultado', c.chave) === null && col(r, 'bloco:receitas', c.chave) === null)).toBe(true);
    // Área = soma dos serviços da área.
    const areas = r.colunas.filter((c) => c.tipo === 'area');
    expect(areas.reduce((s, c) => s + (col(r, 'bloco:despesas', c.chave)?.realizado ?? 0), 0)).toBeCloseTo(170.43, 2);
  });

  it('sem previsto nunca vira 0% e exercício em elaboração mostra só o realizado', async () => {
    await gravar([desp(1, 100)]);
    const r = await lerResultadoPorPlano(p, await como('financeiro@exemplo.local'), { ano: 2025 });
    expect(r.previsaoAprovada).toBe(false);
    expect(col(r, 'bloco:despesas')).toMatchObject({ realizado: 100, previsto: null, execucao: null });
  });

  it('filtros de origem e uso valem antes de somar', async () => {
    await gravar([desp(1, 100), desp(1, 40, { fonte: ids.termo })]);
    const f = await como('financeiro@exemplo.local');
    expect(col(await lerResultadoPorPlano(p, f, { ano: 2025, origem: 'publica' }), 'bloco:despesas')?.realizado).toBe(40);
    expect(col(await lerResultadoPorPlano(p, f, { ano: 2025, uso: 'livre' }), 'bloco:despesas')?.realizado).toBe(100);
    expect(col(await lerResultadoPorPlano(p, f, { ano: 2025, origem: 'publica', uso: 'livre' }), 'bloco:despesas')).toBeNull();
  });

  it('período: um mês, intervalo e final antes do inicial', async () => {
    await gravar([desp(1, 10), desp(2, 20), desp(3, 40)]);
    const f = await como('financeiro@exemplo.local');
    expect(col(await lerResultadoPorPlano(p, f, { ano: 2025, de: '2025-02', ate: '2025-02' }), 'bloco:despesas')?.realizado).toBe(20);
    expect(col(await lerResultadoPorPlano(p, f, { ano: 2025, de: '2025-02', ate: '2025-03' }), 'bloco:despesas')?.realizado).toBe(60);
    await expect(lerResultadoPorPlano(p, f, { ano: 2025, de: '2025-03', ate: '2025-02' })).rejects.toBeInstanceOf(ErroPeriodo);
  });

  it('Coordenação: só o seu escopo, sem Receitas nem Resultado (escopo antes de somar)', async () => {
    await aprovarPrevisao(1000);
    await gravar([desp(1, 100, { servico: 'escola' }), desp(1, 40, { servico: 'ur' }), rec(1, 900)]);
    const r = await lerResultadoPorPlano(p, await como('coord.ur@exemplo.local'), { ano: 2025 });
    expect(r.nivel).toBe('escopo');
    expect(col(r, 'bloco:despesas')?.realizado).toBe(40);
    expect(r.linhas.some((l) => l.id === 'resultado' || l.id === 'bloco:receitas')).toBe(false);
    expect(r.colunas.some((c) => c.chave === 's:escola')).toBe(false);
    expect(r.totais.receita).toBeNull();
  });

  it('Leitura: só o Total geral, com receitas e resultado', async () => {
    await gravar([desp(1, 100), rec(1, 900)]);
    const r = await lerResultadoPorPlano(p, await como('leitura@exemplo.local'), { ano: 2025 });
    expect(r.colunas.map((c) => c.chave)).toEqual(['geral']);
    expect(col(r, 'resultado')?.realizado).toBe(800);
  });

  it('sem nenhuma permissão: sem acesso', async () => {
    await expect(lerResultadoPorPlano(p, await como('dp@exemplo.local'), { ano: 2025 })).rejects.toBeInstanceOf(ErroPermissao);
  });
});
