import { describe, expect, it } from 'vitest';
import { atualizar, ErroConflito, inserir, lerTabela } from '@/nucleo/armazenamento/tabela';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { criarBancoPglite } from '@/nucleo/banco/pglite';
import { TABELAS_DO_NUCLEO } from '@/nucleo/estrutura/tabelas';
import { Aplicacoes, Respostas, TABELAS_SAUDE } from '../dados/tabelas';

const autor = { email: 'admin@exemplo.org.br', agora: () => new Date('2026-03-04T10:00:00.000Z') };

async function abrir() {
  const banco = await criarBancoPglite();
  return { banco, p: { armazenamento: new ArmazenamentoNucleoBanco(banco, [...TABELAS_DO_NUCLEO, ...TABELAS_SAUDE]), idDe: (c: string) => c } };
}

describe('Saúde no banco', () => {
  it('as abas viram tabelas no schema próprio, com os campos pessoais marcados, e o papel da aplicação não apaga', async () => {
    const { banco } = await abrir();
    const t = await banco.consultar<{ n: number }>("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'avaliacao_saude'");
    expect(t[0].n).toBe(3);
    const c = await banco.consultar<{ d: string }>("SELECT col_description('avaliacao_saude.aplicacoes'::regclass, ordinal_position) AS d FROM information_schema.columns WHERE table_schema='avaliacao_saude' AND table_name='aplicacoes' AND column_name='pessoa_id'");
    expect(c[0].d).toBe('sigilo: pessoal');
    await expect(banco.consultar('DELETE FROM avaliacao_saude.aplicacoes')).rejects.toThrow();
  });

  it('datas e números voltam como gravados; resposta sem aplicação é recusada', async () => {
    const { p } = await abrir();
    await expect(inserir(p, Respostas, { aplicacao_id: 'nao-existe', item: 1, valor: 2 }, autor)).rejects.toThrow();
    const a = await inserir(p, Aplicacoes, { pessoa_id: 'p1', instrumento: 'i', versao_instrumento: 1, servico: 's', servico_nome: 'Serviço', periodo_inicio: '2026-01-01', periodo_fim: '2026-06-30', data_ingresso: '2025-03-10', situacao: 'aberta', corrige: null, profissional: null, funcao: null, data_assinatura: null, ciente_por: null, ciente_em: null, justificativa: null, motivo_desistencia: null } as never, autor);
    expect((await lerTabela(p, Aplicacoes)).todos()[0]).toMatchObject({ periodo_inicio: '2026-01-01', data_ingresso: '2025-03-10', corrige: null });
    await inserir(p, Respostas, { aplicacao_id: a.id, item: 3, valor: 2 }, autor);
    expect((await lerTabela(p, Respostas)).todos()[0]).toMatchObject({ item: 3, valor: 2 });
    await expect(inserir(p, Aplicacoes, { ...{ pessoa_id: 'p1', instrumento: 'i', versao_instrumento: 1, servico: 's', servico_nome: 'Serviço', periodo_inicio: '2026-01-01', periodo_fim: '2026-06-30', data_ingresso: '2025-03-10', situacao: 'aberta', corrige: null, profissional: null, funcao: null, data_assinatura: null, ciente_por: null, ciente_em: null, justificativa: null, motivo_desistencia: null }, situacao: 'x' } as never, autor)).rejects.toThrow();
  });

  it('duas gravações com a mesma versão: só uma vale', async () => {
    const { p } = await abrir();
    const a = await inserir(p, Aplicacoes, { pessoa_id: 'p1', instrumento: 'i', versao_instrumento: 1, servico: 's', servico_nome: 'Serviço', periodo_inicio: '2026-01-01', periodo_fim: '2026-06-30', data_ingresso: '2025-03-10', situacao: 'aberta', corrige: null, profissional: null, funcao: null, data_assinatura: null, ciente_por: null, ciente_em: null, justificativa: null, motivo_desistencia: null } as never, autor);
    const res = await Promise.allSettled([atualizar(p, Aplicacoes, a.id, 1, { situacao: 'fechada' }, autor), atualizar(p, Aplicacoes, a.id, 1, { justificativa: 'x' }, autor)]);
    expect(res.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect((res.find((x) => x.status === 'rejected') as PromiseRejectedResult).reason).toBeInstanceOf(ErroConflito);
  });
});
