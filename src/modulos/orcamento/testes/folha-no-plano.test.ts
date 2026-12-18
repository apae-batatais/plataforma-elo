/** Folha prevista nos painéis de execução (#403). Só dados FICTÍCIOS (folha e previsão de 2027 da demonstração). */
import { beforeEach, describe, expect, it } from 'vitest';
import { Autorizador, ErroPermissao } from '@/nucleo/acesso/autorizador';
import { armazenamentoOrcamentoNoBanco } from './apoio-banco';
import { atualizar, inserirRegistros, lerTabela, lerTabelas, type Dados } from '@/nucleo/dados/tabela';
import { popularDadosFicticios } from '@/nucleo/estrutura/dados-ficticios';
import { prepararEstrutura } from '@/nucleo/estrutura/preparar';
import { Atribuicoes, PerfilPermissoes, RegistrosAuditoria, Servicos, Usuarios } from '@/nucleo/estrutura/tabelas';
import { lerPainelExecucao } from '../aplicacao/execucao';
import { CONFLITO, GRUPO_FOLHA_AUTOMATICA, lerFolhaNoPlano, salvarFolhaNoPlano } from '../aplicacao/folha-no-plano';
import { lerPrevisao } from '../aplicacao/previsao';
import { lerResultadoPorPlano } from '../aplicacao/resultado-plano';
import { popularFolhaFicticia, popularPrevisaoFicticia } from '../dados/ficticios';
import { Exercicios, FolhaNoPlano, GruposGasto, ItensContabeis, Realizado, TABELAS_ORCAMENTO } from '../dados/tabelas';
import { manifesto } from '../manifesto';

let p: Dados;
async function como(email: string) {
  const [usuarios, atribuicoes, perfilPermissoes, servicos] = await lerTabelas(p, [Usuarios, Atribuicoes, PerfilPermissoes, Servicos] as const);
  return new Autorizador(email, { usuarios: usuarios.ativos(), atribuicoes: atribuicoes.ativos(), perfilPermissoes: perfilPermissoes.ativos(), servicos: servicos.todos() });
}
const fin = () => como('financeiro@exemplo.local');
const centavos = (v: number) => Math.round(v * 100);

async function aprovar(ano = 2027) {
  const e = (await lerTabela(p, Exercicios)).ativos().find((x) => x.ano === ano);
  if (e) await atualizar(p, Exercicios, e.id, e.versao, { situacao: 'aprovado' }, { email: 'teste' });
  else await inserirRegistros(p, await lerTabela(p, Exercicios), [{ ano, situacao: 'aprovado', aprovado_em: '2027-01-01', aprovado_por: 'x' }], { email: 'teste' });
}
/** Realizado nos 12 meses, para o período cobrir o ano todo. */
async function realizadoNoAno(grupoId: string, fonteId: string) {
  const t = await lerTabela(p, Realizado);
  await inserirRegistros(p, t, Array.from({ length: 12 }, (_, i) => ({
    ano: 2027, mes: `2027-${String(i + 1).padStart(2, '0')}`, tipo: 'despesa', servico: 'ur', grupo_id: grupoId, fonte_id: fonteId, natureza: 'rh', valor: 100, nao_recorrente: false,
  })) as never, { email: 'teste' });
}
async function ids() {
  const [g, f] = await lerTabelas(p, [GruposGasto, (await import('../dados/tabelas')).Fontes] as const);
  return { grupo: g.ativos()[0], outro: g.ativos()[1], fonte: f.ativos()[0] };
}

beforeEach(async () => {
  p = { armazenamento: await armazenamentoOrcamentoNoBanco() };
  await prepararEstrutura(p, {
    tabelas: [...TABELAS_ORCAMENTO] as never,
    perfis: manifesto.perfis,
    permissoes: Object.entries(manifesto.permissoesPorPerfil).flatMap(([perfil, l]) => l.map((permissao) => ({ perfil, permissao }))),
  });
  await popularDadosFicticios(p);
  await popularFolhaFicticia(p);
  await popularPrevisaoFicticia(p);
});

describe('folha prevista no Painel de execução e no Resultado por plano', () => {
  it('sem escolha: linha automática; previsto da folha = Previsão em centavos; total = itens aceitos + folha', async () => {
    await aprovar();
    const x = await ids();
    await realizadoNoAno(x.grupo.id, x.fonte.id);
    const f = await fin();
    const prev = await lerPrevisao(p, f, 2027, { incluirCedidos: false });
    const painel = await lerPainelExecucao(p, f, { ano: 2027 }, '2027-12-31');
    expect(painel.folha).toMatchObject({ automatica: true, grupo: 'Folha de pagamento (automática)' });
    expect(centavos(painel.folha!.anual)).toBe(centavos(prev.folha!.anual));
    const linhaFolha = painel.linhas.filter((l) => l.grupo === 'Folha de pagamento (automática)');
    expect(centavos(linhaFolha.reduce((s, l) => s + l.previsto, 0))).toBe(centavos(prev.folha!.anual));
    const itens = prev.despesas.filter((d) => d.fonte_id).reduce((s, d) => s + centavos(d.valor), 0);
    expect(centavos(painel.despesa.previsto!)).toBe(itens + centavos(prev.folha!.anual));
    // Os dois painéis dão o mesmo previsto de despesas.
    const r = await lerResultadoPorPlano(p, f, { ano: 2027 });
    expect(r.linhas.find((l) => l.id === 'bloco:despesas')?.celulas.geral?.previsto).toBe(painel.despesa.previsto);
    const g = r.linhas.find((l) => l.id === `grupo:${GRUPO_FOLHA_AUTOMATICA}`)!;
    expect(centavos(g.incluiFolha!)).toBe(centavos(prev.folha!.anual));
    expect(r.folha?.automatica).toBe(true);
  });

  it('com escolha de Grupo e Item o previsto cai neles e o total não muda; voltar à automática desfaz', async () => {
    await aprovar();
    const x = await ids();
    await realizadoNoAno(x.grupo.id, x.fonte.id);
    const f = await fin();
    const antes = await lerPainelExecucao(p, f, { ano: 2027 }, '2027-12-31');
    const [item] = await inserirRegistros(p, await lerTabela(p, ItensContabeis), [{ grupo_id: x.grupo.id, nome: 'Salários (teste)' }] as never, { email: 'teste' });
    await salvarFolhaNoPlano(p, f, { ano: 2027, grupoId: x.grupo.id, itemId: item.id });
    const depois = await lerPainelExecucao(p, f, { ano: 2027 }, '2027-12-31');
    expect(depois.despesa.previsto).toBe(antes.despesa.previsto);
    expect(depois.folha).toMatchObject({ automatica: false, grupo: x.grupo.nome, item: 'Salários (teste)' });
    expect(depois.linhas.some((l) => l.grupo === 'Folha de pagamento (automática)')).toBe(false);
    const r = await lerResultadoPorPlano(p, f, { ano: 2027 });
    expect(r.linhas.find((l) => l.id === `item:${x.grupo.id}|${item.id}`)?.incluiFolha).toBe(antes.folha!.anual);
    expect(r.linhas.find((l) => l.id === 'bloco:despesas')?.celulas.geral?.previsto).toBe(antes.despesa.previsto);
    // Voltar à linha automática.
    const lida = await lerFolhaNoPlano(p, f, 2027);
    await salvarFolhaNoPlano(p, f, { ano: 2027, grupoId: null, linhaLida: lida.escolha.linhaId });
    expect((await lerPainelExecucao(p, f, { ano: 2027 }, '2027-12-31')).folha?.automatica).toBe(true);
    expect((await lerTabela(p, FolhaNoPlano)).todos()).toHaveLength(2); // nada é apagado
  });

  it('recusa Item de outro Grupo, Item sem Grupo, Grupo inexistente e conflito de versão', async () => {
    const x = await ids();
    const f = await fin();
    const [item] = await inserirRegistros(p, await lerTabela(p, ItensContabeis), [{ grupo_id: x.outro.id, nome: 'Item (teste)' }] as never, { email: 'teste' });
    await expect(salvarFolhaNoPlano(p, f, { ano: 2027, grupoId: x.grupo.id, itemId: item.id })).rejects.toThrow(/não é deste Grupo/);
    await expect(salvarFolhaNoPlano(p, f, { ano: 2027, grupoId: null, itemId: item.id })).rejects.toThrow(/Grupo/);
    await expect(salvarFolhaNoPlano(p, f, { ano: 2027, grupoId: 'nao-existe' })).rejects.toThrow(/não encontrado/);
    await salvarFolhaNoPlano(p, f, { ano: 2027, grupoId: x.grupo.id });
    await expect(salvarFolhaNoPlano(p, f, { ano: 2027, grupoId: x.outro.id, linhaLida: null })).rejects.toThrow(CONFLITO);
  });

  it('só quem edita a Previsão escolhe e lê a tela; a auditoria guarda colunas, nunca valores', async () => {
    const x = await ids();
    const coord = await como('coord.ur@exemplo.local');
    await expect(salvarFolhaNoPlano(p, coord, { ano: 2027, grupoId: x.grupo.id })).rejects.toBeInstanceOf(ErroPermissao);
    await expect(lerFolhaNoPlano(p, coord, 2027)).rejects.toBeInstanceOf(ErroPermissao);
    await salvarFolhaNoPlano(p, await fin(), { ano: 2027, grupoId: x.grupo.id });
    const aud = (await lerTabela(p, RegistrosAuditoria)).todos().filter((a) => a.entidade === 'FolhaNoPlano');
    expect(aud).toHaveLength(1);
    expect(JSON.stringify(aud[0])).toContain('grupo_id');
    expect(JSON.stringify(aud[0])).not.toContain(x.grupo.id);
  });

  it('o ano sem escolha herda a do ano anterior, e a tela diz de qual ano veio', async () => {
    const x = await ids();
    const f = await fin();
    await salvarFolhaNoPlano(p, f, { ano: 2026, grupoId: x.grupo.id });
    const l = await lerFolhaNoPlano(p, f, 2027);
    expect(l.escolha.grupoId).toBe(x.grupo.id);
    expect(l.herdadaDe).toBe(2026);
    expect(l.escolha.linhaId).toBeNull();
    expect(centavos(l.previstoAnual!)).toBe(centavos((await lerPrevisao(p, f, 2027)).folha!.anual));
  });

  it('Grupo encerrado continua recebendo a folha', async () => {
    await aprovar();
    const x = await ids();
    await realizadoNoAno(x.grupo.id, x.fonte.id);
    const f = await fin();
    await salvarFolhaNoPlano(p, f, { ano: 2027, grupoId: x.grupo.id });
    await atualizar(p, GruposGasto, x.grupo.id, x.grupo.versao, { ativo: false }, { email: 'teste' });
    const r = await lerResultadoPorPlano(p, f, { ano: 2027 });
    expect(r.linhas.find((l) => l.id === `grupo:${x.grupo.id}`)).toMatchObject({ encerrado: true });
    expect(r.linhas.find((l) => l.id === `grupo:${x.grupo.id}`)?.incluiFolha).toBeGreaterThan(0);
  });

  it('folha de outro ano não entra (com aviso) e em elaboração não há previsto', async () => {
    const x = await ids();
    const f = await fin();
    await realizadoNoAno(x.grupo.id, x.fonte.id);
    expect((await lerPainelExecucao(p, f, { ano: 2027 }, '2027-12-31')).folha).toBeNull(); // elaboração
    await aprovar(2028);
    const t = await lerTabela(p, Realizado);
    await inserirRegistros(p, t, [{ ano: 2028, mes: '2028-01', tipo: 'despesa', servico: 'ur', grupo_id: x.grupo.id, fonte_id: x.fonte.id, natureza: 'rh', valor: 1, nao_recorrente: false }] as never, { email: 'teste' });
    const painel = await lerPainelExecucao(p, f, { ano: 2028 }, '2028-12-31');
    expect(painel.folha).toBeNull();
    expect(painel.avisoFolha).toMatch(/folha cadastrada é de 2027/);
  });

  it('Coordenação recebe só o previsto da folha do seu Serviço (sem precisar de folha.ver); o resto não vaza', async () => {
    await aprovar();
    const x = await ids();
    await realizadoNoAno(x.grupo.id, x.fonte.id);
    const f = await fin();
    const prev = await lerPrevisao(p, f, 2027, { incluirCedidos: false });
    const coord = await como('coord.ur@exemplo.local');
    const doUr = prev.folha!.linhas.filter((l) => l.servico === 'ur').reduce((s, l) => s + centavos(l.anual), 0);
    const painel = await lerPainelExecucao(p, coord, { ano: 2027 }, '2027-12-31');
    const folhaVista = painel.linhas.filter((l) => l.grupo === 'Folha de pagamento (automática)').reduce((s, l) => s + centavos(l.previsto), 0);
    expect(folhaVista).toBe(doUr);
    expect(doUr).toBeGreaterThan(0);
    expect(folhaVista).toBeLessThan(centavos(prev.folha!.anual));
    const r = await lerResultadoPorPlano(p, coord, { ano: 2027 });
    expect(r.nivel).toBe('escopo');
  });
});
