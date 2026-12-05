import { describe, expect, it } from 'vitest';
import { atualizar, ErroConflito, inserir, lerTabela } from '@/nucleo/armazenamento/tabela';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { criarBancoPglite } from '@/nucleo/banco/pglite';
import { TABELAS_DO_NUCLEO } from '@/nucleo/estrutura/tabelas';
import { Atividades, ConfigProjetos, HistoricoProjetos, PedidosMudanca, Problemas, Projetos, TABELAS_PROJETOS } from '../dados/tabelas';

const autor = { email: 'admin@exemplo.org.br', agora: () => new Date('2026-03-04T10:00:00.000Z') };

async function abrir() {
  const banco = await criarBancoPglite();
  return { banco, p: { armazenamento: new ArmazenamentoNucleoBanco(banco, [...TABELAS_DO_NUCLEO, ...TABELAS_PROJETOS]), idDe: (c: string) => c } };
}

const projeto = (codigo = 'PRJ-0001') => ({
  codigo, titulo: 'Título', resumo: 'Resumo', tipo: 'interno' as const, porte: 'completo' as const, etapa: 'ideia' as const,
  proponente: 'pessoa@exemplo.org.br', responsavel: null, servico: null, valor_estimado: 10000.5, inicio_previsto: '2026-04-01', fim_previsto: null,
  valor_aprovado: null, termo_id: null, termo_nome: null, encerramento_iniciado_em: null, serie_evento: null, data_evento: null,
  meta_receita: null, fonte_receita_id: null, fonte_receita_nome: null,
});

describe('Projetos no banco', () => {
  it('as 19 abas viram tabelas do schema "projetos"', async () => {
    const { banco } = await abrir();
    const t = await banco.consultar<{ tabela: string }>("SELECT table_name AS tabela FROM information_schema.tables WHERE table_schema = 'projetos'");
    expect(t.map((x) => x.tabela).sort()).toEqual([
      'atividades', 'config_projetos', 'decisoes', 'encerramento', 'eventos', 'indicadores_medidos', 'licoes', 'ligacoes_projeto', 'marco_logico',
      'pareceres', 'pedidos_mudanca', 'portas', 'problemas', 'projeto_documentos', 'projeto_equipe', 'projeto_orcamento', 'projetos', 'relatorios', 'riscos',
    ]);
    expect(TABELAS_PROJETOS).toHaveLength(19);
  });

  it('datas, números e instantes voltam como a aplicação gravou; o papel da aplicação não apaga', async () => {
    const { banco, p } = await abrir();
    const r = await inserir(p, Projetos, projeto(), autor);
    await inserir(p, Atividades, { projeto_id: r.id, descricao: 'A', responsavel: 'a@exemplo.org.br', inicio_previsto: '2026-04-01', fim_previsto: '2026-04-30', inicio_real: null, fim_real: null, situacao: 'a_fazer', peso: 2.5 }, autor);
    await inserir(p, Problemas, { projeto_id: r.id, descricao: 'P', gravidade: 'alto', dono: null, aberto_em: '2026-04-02', aberto_por: 'a@exemplo.org.br', solucao: null, resolvido_em: null }, autor);
    expect((await lerTabela(p, Projetos)).todos()[0]).toMatchObject({ valor_estimado: 10000.5, inicio_previsto: '2026-04-01', fim_previsto: null, responsavel: null });
    expect((await lerTabela(p, Atividades)).todos()[0]).toMatchObject({ inicio_previsto: '2026-04-01', fim_previsto: '2026-04-30', peso: 2.5, inicio_real: null });
    expect((await lerTabela(p, Problemas)).todos()[0]).toMatchObject({ aberto_em: '2026-04-02', resolvido_em: null });
    await expect(banco.consultar('DELETE FROM projetos.projetos')).rejects.toThrow();
  });

  it('o histórico só recebe inclusões, na ordem em que foram feitas', async () => {
    const { banco, p } = await abrir();
    const r = await inserir(p, Projetos, projeto(), autor);
    for (const acao of ['um', 'dois', 'tres']) {
      await inserir(p, HistoricoProjetos, { projeto_id: r.id, em: '2026-03-04T10:00:00.000Z', usuario: 'a@exemplo.org.br', acao, comentario: null }, autor);
    }
    expect((await lerTabela(p, HistoricoProjetos)).todos().map((h) => h.acao)).toEqual(['um', 'dois', 'tres']);
    await expect(banco.consultar("UPDATE projetos.eventos SET acao = 'x'")).rejects.toThrow();
    await expect(banco.consultar('DELETE FROM projetos.eventos')).rejects.toThrow();
  });

  it('duas gravações com a mesma versão: só uma vale', async () => {
    const { p } = await abrir();
    const r = await inserir(p, Projetos, projeto(), autor);
    const res = await Promise.allSettled([
      atualizar(p, Projetos, r.id, 1, { titulo: 'Um' }, autor),
      atualizar(p, Projetos, r.id, 1, { titulo: 'Dois' }, autor),
    ]);
    expect(res.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect((res.find((x) => x.status === 'rejected') as PromiseRejectedResult).reason).toBeInstanceOf(ErroConflito);
  });

  it('valores desconhecidos, código repetido, chave repetida e filhos sem projeto são recusados', async () => {
    const { p } = await abrir();
    await expect(inserir(p, Projetos, { ...projeto(), etapa: 'qualquer' as never }, autor)).rejects.toThrow();
    await inserir(p, Projetos, projeto(), autor);
    await expect(inserir(p, Projetos, projeto(), autor)).rejects.toThrow();
    await inserir(p, ConfigProjetos, { chave: 'limite', valor: '1' }, autor);
    await expect(inserir(p, ConfigProjetos, { chave: 'limite', valor: '2' }, autor)).rejects.toThrow();
    await expect(inserir(p, PedidosMudanca, { projeto_id: 'nao-existe' } as never, autor)).rejects.toThrow();
    await expect(inserir(p, HistoricoProjetos, { projeto_id: 'nao-existe', em: '2026-03-04T10:00:00.000Z', usuario: 'a', acao: 'x', comentario: null }, autor)).rejects.toThrow();
  });
});
