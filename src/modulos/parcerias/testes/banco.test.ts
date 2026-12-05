import { describe, expect, it } from 'vitest';
import { atualizar, ErroConflito, inserir, lerTabela } from '@/nucleo/armazenamento/tabela';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { criarBancoPglite } from '@/nucleo/banco/pglite';
import { TABELAS_DO_NUCLEO } from '@/nucleo/estrutura/tabelas';
import { Aportes, Metas, TABELAS_PARCERIAS, TermoFontes, Termos } from '../dados/tabelas';

const autor = { email: 'admin@exemplo.org.br', agora: () => new Date('2026-03-04T10:00:00.000Z') };

async function abrir() {
  const banco = await criarBancoPglite();
  return { banco, p: { armazenamento: new ArmazenamentoNucleoBanco(banco, [...TABELAS_DO_NUCLEO, ...TABELAS_PARCERIAS]), idDe: (c: string) => c } };
}

const termo = { parceiro: 'Parceiro', situacao: 'em_vigor' as const, inicio: '2026-01-01', fim: '2026-12-31', recursos_proprios: 10.5 };

describe('Parcerias no banco', () => {
  it('as nove abas viram tabelas do schema "parcerias"', async () => {
    const { banco } = await abrir();
    const t = await banco.consultar<{ tabela: string }>("SELECT table_name AS tabela FROM information_schema.tables WHERE table_schema = 'parcerias'");
    expect(t.map((x) => x.tabela).sort()).toEqual(
      ['aporte_parcelas', 'aportes', 'metas', 'termo_equipe', 'termo_fonte_categorias', 'termo_fonte_parcelas', 'termo_fontes', 'termo_servicos', 'termos'],
    );
  });

  it('valores, datas e sim/não voltam como a aplicação gravou; o papel da aplicação não apaga', async () => {
    const { banco, p } = await abrir();
    const t = await inserir(p, Termos, termo, autor);
    const f = await inserir(p, TermoFontes, { termo_id: t.id, nome: 'Fonte', forma: 'global', valor_inicial: 1234.56, cronograma: 'iguais', permite_remanejar: true }, autor);
    const lido = (await lerTabela(p, Termos)).todos()[0];
    expect(lido).toMatchObject({ inicio: '2026-01-01', recursos_proprios: 10.5, tipo: null });
    expect((await lerTabela(p, TermoFontes)).todos()[0]).toMatchObject({ id: f.id, valor_inicial: 1234.56, permite_remanejar: true, periodicidade: null });
    await expect(banco.consultar('DELETE FROM parcerias.termos')).rejects.toThrow();
  });

  it('duas gravações com a mesma versão: só uma vale', async () => {
    const { p } = await abrir();
    const t = await inserir(p, Termos, termo, autor);
    const r = await Promise.allSettled([
      atualizar(p, Termos, t.id, 1, { parceiro: 'Um' }, autor),
      atualizar(p, Termos, t.id, 1, { parceiro: 'Dois' }, autor),
    ]);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect((r.find((x) => x.status === 'rejected') as PromiseRejectedResult).reason).toBeInstanceOf(ErroConflito);
  });

  it('situação e tipo só aceitam os valores conhecidos; filhos exigem o termo existente', async () => {
    const { p } = await abrir();
    await expect(inserir(p, Termos, { ...termo, situacao: 'qualquer' as never }, autor)).rejects.toThrow();
    await expect(inserir(p, Metas, { termo_id: 'nao-existe', descricao: 'M', unidade: 'alunos', fonte_numero: 'manual' }, autor)).rejects.toThrow();
    await expect(
      inserir(p, Aportes, { termo_id: 'x', fonte_id: 'y', tipo: 'aditivo', registrado_em: '2026-01-01', inicio: '2026-01-01', fim: '2026-02-01', valor: 1, cronograma: 'iguais' }, autor),
    ).rejects.toThrow();
  });

  it('listas voltam na ordem em que foram gravadas', async () => {
    const { p } = await abrir();
    for (const parceiro of ['B', 'A', 'C']) await inserir(p, Termos, { ...termo, parceiro }, autor);
    expect((await lerTabela(p, Termos)).todos().map((x) => x.parceiro)).toEqual(['B', 'A', 'C']);
  });
});
