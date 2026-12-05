import { describe, expect, it } from 'vitest';
import { atualizar, ErroConflito, inserir, lerTabela } from '@/nucleo/armazenamento/tabela';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { criarBancoPglite } from '@/nucleo/banco/pglite';
import { TABELAS_DO_NUCLEO } from '@/nucleo/estrutura/tabelas';
import { Contas, Exercicios, Fontes, Postos, Saldos, TABELAS_ORCAMENTO } from '../dados/tabelas';

const autor = { email: 'admin@exemplo.org.br', agora: () => new Date('2026-03-04T10:00:00.000Z') };

async function abrir() {
  const banco = await criarBancoPglite();
  return { banco, p: { armazenamento: new ArmazenamentoNucleoBanco(banco, [...TABELAS_DO_NUCLEO, ...TABELAS_ORCAMENTO]), idDe: (c: string) => c } };
}

describe('Orçamento no banco', () => {
  it('as 40 abas viram tabelas nos três schemas do módulo', async () => {
    const { banco } = await abrir();
    const t = await banco.consultar<{ s: string; n: number }>(
      "SELECT table_schema AS s, count(*)::int AS n FROM information_schema.tables WHERE table_schema LIKE 'orcamento%' GROUP BY 1 ORDER BY 1",
    );
    expect(t.reduce((a, x) => a + x.n, 0)).toBe(40);
    expect(t.map((x) => x.s)).toEqual(['orcamento', 'orcamento_execucao', 'orcamento_folha']);
    expect(TABELAS_ORCAMENTO).toHaveLength(40);
  });

  it('datas, números e a marcação de sigilo voltam como a aplicação gravou; o papel da aplicação não apaga', async () => {
    const { banco, p } = await abrir();
    await inserir(p, Postos, { ficha: '1', colaborador: 'Pessoa', cargo: 'Cargo', departamento: null, carga_horaria: 200, inicio: '2026-01-05', desligamento: null, observacao: null, contrato: null, mes_ferias: 7 }, autor);
    expect((await lerTabela(p, Postos)).todos()[0]).toMatchObject({ carga_horaria: 200, inicio: '2026-01-05', desligamento: null, mes_ferias: 7 });
    const c = await banco.consultar<{ d: string }>("SELECT col_description('orcamento_folha.funcionarios'::regclass, ordinal_position) AS d FROM information_schema.columns WHERE table_schema='orcamento_folha' AND table_name='funcionarios' AND column_name='colaborador'");
    expect(c[0].d).toBe('sigilo: pessoal');
    await expect(banco.consultar('DELETE FROM orcamento_folha.funcionarios')).rejects.toThrow();
  });

  it('valores desconhecidos, mês fora do formato e filhos sem pai são recusados', async () => {
    const { p } = await abrir();
    await expect(inserir(p, Fontes, { nome: 'F', natureza: 'x' as never, uso: 'livre', codigo_conta: null }, autor)).rejects.toThrow();
    await expect(inserir(p, Saldos, { conta_id: 'nao-existe', mes: '2026-03', saldo: 1 }, autor)).rejects.toThrow();
    const conta = await inserir(p, Contas, { banco: 'B', agencia: null, conta: null, tipo: 'movimento', classe: 'livre_disponivel', fonte_id: null, unidade: null }, autor);
    await expect(inserir(p, Saldos, { conta_id: conta.id, mes: '2026-13', saldo: 1 }, autor)).rejects.toThrow();
    await inserir(p, Saldos, { conta_id: conta.id, mes: '2026-03', saldo: 1234.56 }, autor);
    expect((await lerTabela(p, Saldos)).todos()[0]).toMatchObject({ mes: '2026-03', saldo: 1234.56 });
  });

  it('duas gravações com a mesma versão: só uma vale', async () => {
    const { p } = await abrir();
    const r = await inserir(p, Exercicios, { ano: 2027, situacao: 'elaboracao', aprovado_em: null, aprovado_por: null }, autor);
    const res = await Promise.allSettled([
      atualizar(p, Exercicios, r.id, 1, { situacao: 'aprovado' }, autor),
      atualizar(p, Exercicios, r.id, 1, { situacao: 'encerrado' }, autor),
    ]);
    expect(res.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect((res.find((x) => x.status === 'rejected') as PromiseRejectedResult).reason).toBeInstanceOf(ErroConflito);
  });
});
