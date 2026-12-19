/** Cadastro de fonte (#407, regras 29 a 34): cronograma em tabela, plano com contrapartida, quem altera. Dados FICTÍCIOS. */
import { beforeEach, describe, expect, it } from 'vitest';
import { Autorizador, ErroPermissao } from '@/nucleo/acesso/autorizador';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { novoBancoMigrado } from '../../../../tests/apoio/banco-migrado';
import { lerTabela, lerTabelas, atualizar, type Dados } from '@/nucleo/dados/tabela';
import { popularDadosFicticios } from '@/nucleo/estrutura/dados-ficticios';
import { prepararEstrutura } from '@/nucleo/estrutura/preparar';
import { Atribuicoes, TABELAS_DO_NUCLEO, PerfilPermissoes, Servicos, Usuarios } from '@/nucleo/estrutura/tabelas';
import { adicionarFonte, criarTermo, detalharTermo, ErroTermo, termoParaProjeto, termosParaOrcamento, type DadosTermo } from '../aplicacao/parcerias';
import { TABELAS_PARCERIAS, TermoFontes } from '../dados/tabelas';
import { contrapartidaDaFonte, conferirPlano, modoDoCronograma } from '../dominio/termos';
import { manifesto } from '../manifesto';

let p: Dados;
async function como(email: string) {
  const [usuarios, atribuicoes, perfilPermissoes, servicos] = await lerTabelas(p, [Usuarios, Atribuicoes, PerfilPermissoes, Servicos] as const);
  return new Autorizador(email, { usuarios: usuarios.ativos(), atribuicoes: atribuicoes.ativos(), perfilPermissoes: perfilPermissoes.ativos(), servicos: servicos.todos() });
}
const AGORA = new Date('2026-10-15T12:00:00Z');
const termoBase = (fontes: DadosTermo['fontes']): DadosTermo => ({
  parceiro: 'Parceiro (exemplo)', numero: '9/2026', tipo: 'fomento', inicio: '2026-01-01', fim: '2026-12-31', unidadeMeta: 'alunos',
  servicos: [{ servico: 'escola', vagasOferecidas: 60, vagasCusteadas: 50 }], fontes,
});
const fonte = (extra: Partial<DadosTermo['fontes'][number]> = {}): DadosTermo['fontes'][number] => ({
  nome: 'Fonte A', forma: 'global', valorInicial: 1000, cronograma: 'digitado', parcelas: [{ mes: '2026-03', valor: 500 }, { mes: '2026-09', valor: 500 }], ...extra,
});

beforeEach(async () => {
  p = { armazenamento: new ArmazenamentoNucleoBanco(await novoBancoMigrado(), [...TABELAS_DO_NUCLEO, ...TABELAS_PARCERIAS]) };
  const permissoes = Object.entries(manifesto.permissoesPorPerfil).flatMap(([perfil, l]) => l.map((permissao) => ({ perfil, permissao })));
  await prepararEstrutura(p, { tabelas: [...TABELAS_PARCERIAS] as never, perfis: manifesto.perfis, permissoes });
  await popularDadosFicticios(p);
});

async function criar(fontes: DadosTermo['fontes']) {
  const q = await como('financeiro@exemplo.local');
  const id = await criarTermo(p, q, termoBase(fontes), AGORA);
  return { q, id, ficha: () => detalharTermo(p, q, id, AGORA) };
}

describe('contrapartida por categoria (regras 29 a 32)', () => {
  it('a contrapartida da fonte é a soma da coluna, e fica fora da conferência do valor da fonte', async () => {
    const { ficha } = await criar([fonte({ categorias: [{ categoria: 'Pessoal', valor: 700, contrapartida: 100 }, { categoria: 'Materiais', valor: 300, contrapartida: 50.5 }] })]);
    const f = (await ficha()).fontes[0];
    expect(f.recursosProprios).toBe(150.5);
    expect(f.contrapartidaAntiga).toBe(false);
    expect(f.categorias.map((c) => c.contrapartida)).toEqual([100, 50.5]);
    expect((await ficha()).pontosDeAtencao.join(' ')).not.toMatch(/Plano de aplicação/);
  });
  it('valor da parceria que não bate com a fonte só avisa, mostrando a contrapartida à parte', async () => {
    const { ficha } = await criar([fonte({ categorias: [{ categoria: 'Pessoal', valor: 600, contrapartida: 80 }] })]);
    expect((await ficha()).pontosDeAtencao.join(' ')).toMatch(/valor da parceria R\$\s?600,00 de R\$\s?1\.000,00/);
  });
  it('categoria só com contrapartida é aceita; repetida (sem acento ou maiúscula), sem nome ou negativa não', async () => {
    expect(conferirPlano([{ categoria: 'Pessoal', valor: 0, contrapartida: 10 }], 'x')).toEqual([{ categoria: 'Pessoal', valor: 0, contrapartida: 10 }]);
    expect(() => conferirPlano([{ categoria: 'Serviços', valor: 1 }, { categoria: 'servicos', valor: 2 }], 'x')).toThrow(/duas vezes/);
    expect(() => conferirPlano([{ categoria: ' ', valor: 1 }], 'x')).toThrow(/nome da categoria/);
    expect(() => conferirPlano([{ categoria: 'A', valor: -1 }], 'x')).toThrow(/negativos/);
    expect(() => conferirPlano([{ categoria: 'A', valor: Number.NaN }], 'x')).toThrow(/números/);
  });
  it('erro de plano não grava a fonte', async () => {
    const q = await como('financeiro@exemplo.local');
    await expect(criarTermo(p, q, termoBase([fonte({ categorias: [{ categoria: 'A', valor: -5 }] })]), AGORA)).rejects.toThrow(ErroTermo);
    expect((await lerTabela(p, TermoFontes)).ativos()).toHaveLength(0);
  });
  it('fonte antiga: valor antigo vale e avisa; com contrapartida por categoria o antigo deixa de contar', async () => {
    expect(contrapartidaDaFonte([], 300)).toEqual({ valor: 300, antiga: true });
    expect(contrapartidaDaFonte([{ contrapartida: 0 }], 300)).toEqual({ valor: 300, antiga: true });
    expect(contrapartidaDaFonte([{ contrapartida: 40 }], 300)).toEqual({ valor: 40, antiga: false });
    expect(contrapartidaDaFonte([], null)).toEqual({ valor: null, antiga: false });
    const { id, q, ficha } = await criar([fonte({ categorias: [{ categoria: 'Pessoal', valor: 1000 }] })]);
    const linha = (await lerTabela(p, TermoFontes)).ativos()[0];
    await atualizar(p, TermoFontes, linha.id, linha.versao, { recursos_proprios: 300 }, { email: q.email });
    const f = (await ficha()).fontes[0];
    expect(f).toMatchObject({ recursosProprios: 300, contrapartidaAntiga: true });
    expect((await ficha()).pontosDeAtencao.join(' ')).toMatch(/informada antes da tabela: distribua pelas categorias/);
    expect((await termosParaOrcamento(p, AGORA)).find((t) => t.id === id)!.fontes[0].recursosProprios).toBe(300);
  });
  it('o catálogo do Orçamento e o do Projetos mostram o mesmo número da ficha, com a contrapartida por categoria', async () => {
    const { id, q, ficha } = await criar([fonte({ categorias: [{ categoria: 'Pessoal', valor: 1000, contrapartida: 120 }] })]);
    const f = (await ficha()).fontes[0];
    const orc = (await termosParaOrcamento(p, AGORA)).find((t) => t.id === id)!.fontes[0];
    expect(orc.recursosProprios).toBe(f.recursosProprios);
    expect(orc.categorias[0].contrapartida).toBe(120);
    expect((await termoParaProjeto(p, q, id, AGORA))!.fontes[0].plano[0]).toMatchObject({ categoria: 'Pessoal', valor: 1000, contrapartida: 120 });
  });
});

describe('cronograma em tabela (regras 33 e 34)', () => {
  it('modo gravado: iguais quando as parcelas são a divisão igual (centavos na última); digitado senão', () => {
    expect(modoDoCronograma(100, [{ mes: '2026-01', valor: 33.33 }, { mes: '2026-02', valor: 33.33 }, { mes: '2026-03', valor: 33.34 }])).toBe('iguais');
    expect(modoDoCronograma(100, [{ mes: '2026-01', valor: 50 }, { mes: '2026-02', valor: 50.01 }])).toBe('digitado');
    expect(modoDoCronograma(100, [{ mes: '2026-01', valor: 60 }, { mes: '2026-02', valor: 40 }])).toBe('digitado');
    expect(modoDoCronograma(100, [])).toBe('digitado');
  });
  it('a fonte grava o modo pelas parcelas, não pelo que veio na entrada', async () => {
    const { ficha } = await criar([
      fonte({ nome: 'Igual', parcelas: [{ mes: '2026-03', valor: 500 }, { mes: '2026-09', valor: 500 }] }),
      fonte({ nome: 'Desigual', parcelas: [{ mes: '2026-03', valor: 700 }, { mes: '2026-09', valor: 200 }] }),
    ]);
    const f = (await ficha()).fontes;
    expect(f.find((x) => x.nome === 'Igual')!.cronograma).toBe('iguais');
    expect(f.find((x) => x.nome === 'Desigual')!.cronograma).toBe('digitado');
    expect((await ficha()).pontosDeAtencao.join(' ')).toMatch(/Desigual.*soma/);
  });
  it('sem parcela, mês fora da vigência e mês repetido são recusados', async () => {
    const q = await como('financeiro@exemplo.local');
    await expect(criarTermo(p, q, termoBase([fonte({ parcelas: [] })]), AGORA)).rejects.toThrow(/ao menos uma parcela/);
    await expect(criarTermo(p, q, termoBase([fonte({ parcelas: [{ mes: '2027-01', valor: 1000 }] })]), AGORA)).rejects.toThrow(/fora da vigência/);
    await expect(criarTermo(p, q, termoBase([fonte({ parcelas: [{ mes: '2026-03', valor: 500 }, { mes: '2026-03', valor: 500 }] })]), AGORA)).rejects.toThrow(/repete um mês/);
  });
  it('soma diferente do valor da fonte avisa e não bloqueia', async () => {
    const { ficha } = await criar([fonte({ parcelas: [{ mes: '2026-03', valor: 400 }] })]);
    expect((await ficha()).fontes).toHaveLength(1);
    expect((await ficha()).pontosDeAtencao.join(' ')).toMatch(/diferença/);
  });
});

describe('quem altera', () => {
  it('só parcerias.termos.editar adiciona fonte; sem permissão nada é gravado', async () => {
    const { id } = await criar([fonte()]);
    const sem = await como('funcionario@exemplo.local');
    await expect(adicionarFonte(p, sem, id, fonte({ nome: 'Outra', categorias: [{ categoria: 'A', valor: 1, contrapartida: 1 }] }), AGORA)).rejects.toThrow(ErroPermissao);
    expect((await lerTabela(p, TermoFontes)).ativos()).toHaveLength(1);
    const q = await como('financeiro@exemplo.local');
    await adicionarFonte(p, q, id, fonte({ nome: 'Outra', categorias: [{ categoria: 'A', valor: 1, contrapartida: 1 }] }), AGORA);
    expect((await lerTabela(p, TermoFontes)).ativos()).toHaveLength(2);
  });
});
