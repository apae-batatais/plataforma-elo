import { describe, expect, it } from 'vitest';
import { atualizar, ErroConflito, inserir, lerTabela } from '@/nucleo/armazenamento/tabela';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { criarBancoPglite } from '@/nucleo/banco/pglite';
import { TABELAS_DO_NUCLEO } from '@/nucleo/estrutura/tabelas';
import { CalendarioComunicacao, EnviosComunicacao, HistoricoComunicacao, PedidosComunicacao, PublicacoesComunicacao, TABELAS_COMUNICACAO } from '../dados/tabelas';

const autor = { email: 'admin@exemplo.org.br', agora: () => new Date('2026-03-04T10:00:00.000Z') };

async function abrir() {
  const banco = await criarBancoPglite();
  return { banco, p: { armazenamento: new ArmazenamentoNucleoBanco(banco, [...TABELAS_DO_NUCLEO, ...TABELAS_COMUNICACAO]), idDe: (c: string) => c } };
}

const pedido = (numero = 'COM-2026-0001') => ({
  numero, solicitante: 'pessoa@exemplo.org.br', solicitante_nome: 'Pessoa', area: 'sede', tipo_peca: 'release' as const, titulo: 'Título',
  descricao: 'Texto', data_desejada: '2026-03-20', urgente: false, situacao: 'aguardando_revisao' as const,
  enviado_em: '2026-03-04T10:00:00.000Z', envio_automatico: true, destinatarios: '{"grupos":["g1"],"contatos":[]}',
});

describe('Comunicação no banco', () => {
  it('as dez abas viram tabelas do schema "comunicacao"', async () => {
    const { banco } = await abrir();
    const t = await banco.consultar<{ tabela: string }>("SELECT table_name AS tabela FROM information_schema.tables WHERE table_schema = 'comunicacao'");
    expect(t.map((x) => x.tabela).sort()).toEqual(['anexos', 'calendario', 'contato_grupos', 'contatos', 'envios', 'eventos', 'grupos', 'parametros', 'pedidos', 'publicacoes']);
  });

  it('datas, instantes, números, booleanos e JSON voltam como a aplicação gravou; o papel da aplicação não apaga', async () => {
    const { banco, p } = await abrir();
    const c = await inserir(p, CalendarioComunicacao, { tema: 'Tema', tipo_data: 'periodo', inicio: '2026-03-10', fim: '2026-03-20', tipos: 'post_instagram,release' }, autor);
    const r = await inserir(p, PedidosComunicacao, { ...pedido(), calendario_id: c.id }, autor);
    await inserir(p, PublicacoesComunicacao, { pedido_id: r.id, tipo: 'post', prevista_para: '2026-03-20T13:00:00.000Z', situacao: 'pendente', tentativas: 0, alcance: 12.5 }, autor);
    await inserir(p, EnviosComunicacao, { pedido_id: r.id, tipo: 'release', assunto: 'A', previsto_para: '2026-03-20T13:00:00.000Z', proxima_tentativa: '2026-03-20T13:00:00.000Z', situacao: 'pendente', tentativas: 0 }, autor);
    expect((await lerTabela(p, CalendarioComunicacao)).todos()[0]).toMatchObject({ inicio: '2026-03-10', fim: '2026-03-20' });
    const lido = (await lerTabela(p, PedidosComunicacao)).todos()[0];
    expect(lido).toMatchObject({ data_desejada: '2026-03-20', urgente: false, envio_automatico: true, enviado_em: '2026-03-04T10:00:00.000Z', agendado_para: null, publicacao_automatica: false });
    expect(lido.destinatarios).toBe('{"grupos":["g1"],"contatos":[]}');
    expect((await lerTabela(p, PublicacoesComunicacao)).todos()[0]).toMatchObject({ tentativas: 0, alcance: 12.5, curtidas: null, prevista_para: '2026-03-20T13:00:00.000Z' });
    expect((await lerTabela(p, EnviosComunicacao)).todos()[0]).toMatchObject({ situacao: 'pendente', enviado_em: null });
    await expect(banco.consultar('DELETE FROM comunicacao.pedidos')).rejects.toThrow();
  });

  it('o histórico só recebe inclusões, na ordem em que foram feitas', async () => {
    const { banco, p } = await abrir();
    const r = await inserir(p, PedidosComunicacao, pedido(), autor);
    for (const para of ['aguardando_revisao', 'em_revisao', 'aguardando_aprovacao']) {
      await inserir(p, HistoricoComunicacao, { pedido_id: r.id, em: '2026-03-04T10:00:00.000Z', usuario: 'a@exemplo.org.br', acao: 'x', para }, autor);
    }
    expect((await lerTabela(p, HistoricoComunicacao)).todos().map((h) => h.para)).toEqual(['aguardando_revisao', 'em_revisao', 'aguardando_aprovacao']);
    await expect(banco.consultar("UPDATE comunicacao.eventos SET para = 'x'")).rejects.toThrow();
    await expect(banco.consultar('DELETE FROM comunicacao.eventos')).rejects.toThrow();
  });

  it('duas gravações com a mesma versão: só uma vale', async () => {
    const { p } = await abrir();
    const r = await inserir(p, PedidosComunicacao, pedido(), autor);
    const res = await Promise.allSettled([
      atualizar(p, PedidosComunicacao, r.id, 1, { titulo: 'Um' }, autor),
      atualizar(p, PedidosComunicacao, r.id, 1, { titulo: 'Dois' }, autor),
    ]);
    expect(res.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect((res.find((x) => x.status === 'rejected') as PromiseRejectedResult).reason).toBeInstanceOf(ErroConflito);
  });

  it('situação só aceita valores conhecidos, número do pedido não repete e filhos exigem o pedido', async () => {
    const { p } = await abrir();
    await expect(inserir(p, PedidosComunicacao, { ...pedido(), situacao: 'qualquer' as never }, autor)).rejects.toThrow();
    await inserir(p, PedidosComunicacao, pedido(), autor);
    await expect(inserir(p, PedidosComunicacao, pedido(), autor)).rejects.toThrow();
    await expect(inserir(p, HistoricoComunicacao, { pedido_id: 'nao-existe', em: '2026-03-04T10:00:00.000Z', usuario: 'a', acao: 'x', para: 'y' }, autor)).rejects.toThrow();
  });
});
