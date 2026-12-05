import { describe, expect, it } from 'vitest';
import { atualizar, ErroConflito, inserir, lerTabela } from '@/nucleo/armazenamento/tabela';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { criarBancoPglite } from '@/nucleo/banco/pglite';
import { TABELAS_DO_NUCLEO } from '@/nucleo/estrutura/tabelas';
import { Aplicacoes, Respostas, TABELAS_AVALIACAO } from '../dados/tabelas';

const autor = { email: 'admin@exemplo.org.br', agora: () => new Date('2026-03-04T10:00:00.000Z') };

async function abrir() {
  const banco = await criarBancoPglite();
  return { banco, p: { armazenamento: new ArmazenamentoNucleoBanco(banco, [...TABELAS_DO_NUCLEO, ...TABELAS_AVALIACAO]), idDe: (c: string) => c } };
}

describe('Assistência Social no banco', () => {
  it('as abas viram tabelas no schema próprio, com os campos pessoais marcados, e o papel da aplicação não apaga', async () => {
    const { banco } = await abrir();
    const t = await banco.consultar<{ n: number }>("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'avaliacao_assistencia'");
    expect(t[0].n).toBe(5);
    const c = await banco.consultar<{ d: string }>("SELECT col_description('avaliacao_assistencia.aplicacoes'::regclass, ordinal_position) AS d FROM information_schema.columns WHERE table_schema='avaliacao_assistencia' AND table_name='aplicacoes' AND column_name='pessoa_id'");
    expect(c[0].d).toBe('sigilo: pessoal');
    await expect(banco.consultar('DELETE FROM avaliacao_assistencia.aplicacoes')).rejects.toThrow();
  });

  it('datas voltam como gravadas; resposta sem aplicação e valor fora da lista são recusados', async () => {
    const { p } = await abrir();
    await expect(inserir(p, Respostas, { aplicacao_id: 'nao-existe', item: 1, valor: '2' }, autor)).rejects.toThrow();
    const a = await inserir(p, Aplicacoes, { pessoa_id: 'p1', instrumento: 'i', instrumento_versao: 1, servico: 's', servico_nome: 'Serviço', tipo: 'Inicial', data: '2026-02-03', situacao: 'aberta', corrige: null, profissional: null, registro_profissional: null, justificativa: null, motivo_desistencia: null }, autor);
    expect((await lerTabela(p, Aplicacoes)).todos()[0]).toMatchObject({ data: '2026-02-03', instrumento_versao: 1, corrige: null });
    await inserir(p, Respostas, { aplicacao_id: a.id, item: 1, valor: 'nao_se_aplica' }, autor);
    expect((await lerTabela(p, Respostas)).todos()[0]).toMatchObject({ item: 1, valor: 'nao_se_aplica' });
    await expect(inserir(p, Aplicacoes, { ...a, situacao: 'x' as never, corrige: null }, autor)).rejects.toThrow();
  });

  it('duas gravações com a mesma versão: só uma vale', async () => {
    const { p } = await abrir();
    const a = await inserir(p, Aplicacoes, { pessoa_id: 'p1', instrumento: 'i', instrumento_versao: 1, servico: 's', servico_nome: 'Serviço', tipo: 'Inicial', data: '2026-02-03', situacao: 'aberta', corrige: null, profissional: null, registro_profissional: null, justificativa: null, motivo_desistencia: null }, autor);
    const res = await Promise.allSettled([atualizar(p, Aplicacoes, a.id, 1, { situacao: 'fechada' }, autor), atualizar(p, Aplicacoes, a.id, 1, { justificativa: 'x' }, autor)]);
    expect(res.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect((res.find((x) => x.status === 'rejected') as PromiseRejectedResult).reason).toBeInstanceOf(ErroConflito);
  });
});
