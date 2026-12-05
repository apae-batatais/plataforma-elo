import { describe, expect, it } from 'vitest';
import { atualizar, ErroConflito, inserir, lerTabela } from '@/nucleo/armazenamento/tabela';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { criarBancoPglite } from '@/nucleo/banco/pglite';
import { TABELAS_DO_NUCLEO } from '@/nucleo/estrutura/tabelas';
import { RequisicaoCentros, RequisicaoHistorico, RequisicaoItens, Requisicoes, ResumosEnviados, TABELAS_REQUISICOES, TiposRequisicao, VeiculoManutencoes, Veiculos } from '../dados/tabelas';

const autor = { email: 'admin@exemplo.org.br', agora: () => new Date('2026-03-04T10:00:00.000Z') };

async function abrir() {
  const banco = await criarBancoPglite();
  return { banco, p: { armazenamento: new ArmazenamentoNucleoBanco(banco, [...TABELAS_DO_NUCLEO, ...TABELAS_REQUISICOES]), idDe: (c: string) => c } };
}

const tipo = { nome: 'Tipo', categoria: 'material' as const, formulario: 'materiais' as const, perfil_responsavel: 'almoxarifado', prazo_aprovacao: 8, prazo_atendimento: 16 };
const pedido = (tipo_id: string, numero = 'REQ-2026-0001') => ({
  numero, tipo_id, requisitante: 'pessoa@exemplo.org.br', requisitante_nome: 'Pessoa', area: 'sede', situacao: 'enviada' as const,
  aprovacao: 'coordenacao' as const, enviada_em: '2026-03-04T10:00:00.000Z', detalhes: '{"a":1}', valor_estimado: 10.5,
});

describe('Requisições no banco', () => {
  it('as quinze abas viram tabelas do schema "requisicoes"', async () => {
    const { banco } = await abrir();
    const t = await banco.consultar<{ tabela: string }>("SELECT table_name AS tabela FROM information_schema.tables WHERE table_schema = 'requisicoes'");
    expect(t.map((x) => x.tabela).sort()).toEqual(
      ['anexos', 'catalogo_itens', 'centros', 'espaco_indisponibilidades', 'espacos', 'eventos', 'feriados', 'itens', 'parametros', 'requisicoes', 'resumos_enviados', 'tipos', 'veiculo_manutencoes', 'veiculo_usos', 'veiculos'],
    );
  });

  it('datas, instantes, números e JSON voltam como a aplicação gravou; o papel da aplicação não apaga', async () => {
    const { banco, p } = await abrir();
    const t = await inserir(p, TiposRequisicao, tipo, autor);
    const r = await inserir(p, Requisicoes, pedido(t.id), autor);
    await inserir(p, RequisicaoItens, { requisicao_id: r.id, ordem: 2, quantidade: 1.5, unidade: 'un', descricao: 'Item' }, autor);
    await inserir(p, RequisicaoCentros, { requisicao_id: r.id, servico: 'sede', percentual: 100 }, autor);
    const v = await inserir(p, Veiculos, { nome: 'Carro', placa: 'AAA0A00', capacidade: 4 }, autor);
    await inserir(p, VeiculoManutencoes, { veiculo_id: v.id, data_prevista: '2026-05-01' }, autor);
    await inserir(p, ResumosEnviados, { dia: '2026-03-04', pessoas: 3 }, autor);
    const lido = (await lerTabela(p, Requisicoes)).todos()[0];
    expect(lido).toMatchObject({ enviada_em: '2026-03-04T10:00:00.000Z', valor_estimado: 10.5, decidida_em: null, valor_gasto: null });
    expect(JSON.parse(lido.detalhes as string)).toEqual({ a: 1 });
    expect((await lerTabela(p, RequisicaoItens)).todos()[0]).toMatchObject({ ordem: 2, quantidade: 1.5, atendido: null });
    expect((await lerTabela(p, VeiculoManutencoes)).todos()[0]).toMatchObject({ data_prevista: '2026-05-01', feita_em: null });
    expect((await lerTabela(p, ResumosEnviados)).todos()[0]).toMatchObject({ dia: '2026-03-04', pessoas: 3 });
    await expect(banco.consultar('DELETE FROM requisicoes.requisicoes')).rejects.toThrow();
  });

  it('o histórico só recebe inclusões, na ordem em que foram feitas', async () => {
    const { banco, p } = await abrir();
    const t = await inserir(p, TiposRequisicao, tipo, autor);
    const r = await inserir(p, Requisicoes, pedido(t.id), autor);
    for (const para of ['enviada', 'aprovada', 'atendida']) {
      await inserir(p, RequisicaoHistorico, { requisicao_id: r.id, em: '2026-03-04T10:00:00.000Z', usuario: 'a@exemplo.org.br', acao: 'x', para }, autor);
    }
    expect((await lerTabela(p, RequisicaoHistorico)).todos().map((h) => h.para)).toEqual(['enviada', 'aprovada', 'atendida']);
    await expect(banco.consultar("UPDATE requisicoes.eventos SET para = 'x'")).rejects.toThrow();
    await expect(banco.consultar('DELETE FROM requisicoes.eventos')).rejects.toThrow();
  });

  it('duas gravações com a mesma versão: só uma vale', async () => {
    const { p } = await abrir();
    const t = await inserir(p, TiposRequisicao, tipo, autor);
    const r = await Promise.allSettled([
      atualizar(p, TiposRequisicao, t.id, 1, { nome: 'Um' }, autor),
      atualizar(p, TiposRequisicao, t.id, 1, { nome: 'Dois' }, autor),
    ]);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect((r.find((x) => x.status === 'rejected') as PromiseRejectedResult).reason).toBeInstanceOf(ErroConflito);
  });

  it('situação só aceita valores conhecidos, número de requisição não repete e filhos exigem o pedido', async () => {
    const { p } = await abrir();
    const t = await inserir(p, TiposRequisicao, tipo, autor);
    await expect(inserir(p, Requisicoes, { ...pedido(t.id), situacao: 'qualquer' as never }, autor)).rejects.toThrow();
    await inserir(p, Requisicoes, pedido(t.id), autor);
    await expect(inserir(p, Requisicoes, pedido(t.id), autor)).rejects.toThrow();
    await expect(inserir(p, RequisicaoCentros, { requisicao_id: 'nao-existe', servico: 'sede', percentual: 100 }, autor)).rejects.toThrow();
  });
});
