import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { bancoDeTeste } from '../apoio/banco-teste';
import {
  atualizar,
  atualizarVarios,
  cabecalhoDe,
  definirTabela,
  ErroConflito,
  inserir,
  lerTabela,
  lerTabelas,
  numeroOpcional,
  texto,
  textoOpcional,
  type Planilhas,
} from '@/nucleo/armazenamento/tabela';

const Itens = definirTabela({
  planilha: 'teste',
  aba: 'Itens',
  esquema: z.object({ nome: texto(), quantidade: numeroOpcional(), obs: textoOpcional() }),
});

const Log = definirTabela({
  planilha: 'teste',
  aba: 'Log',
  modo: 'somente_inclusao',
  esquema: z.object({ mensagem: texto() }),
});

/** Tabelas de teste no schema `teste` (o banco real só tem as dos apps); o papel da aplicação não apaga nada. */
const MIGRACAO_TESTE = {
  nome: 'tabelas_de_teste',
  sql: `CREATE SCHEMA teste;
GRANT USAGE ON SCHEMA teste TO elo_app;
CREATE TABLE teste.itens (
  id text PRIMARY KEY, versao integer NOT NULL, ativo boolean NOT NULL,
  criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
  nome text NOT NULL, quantidade numeric, obs text, ordem bigint GENERATED ALWAYS AS IDENTITY);
CREATE TABLE teste.eventos (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, mensagem text NOT NULL);
GRANT SELECT, INSERT, UPDATE ON teste.itens TO elo_app;
GRANT SELECT, INSERT ON teste.eventos TO elo_app;`,
};

async function novas(): Promise<Planilhas> {
  const banco = await bancoDeTeste({ migracoesExtras: [MIGRACAO_TESTE] });
  return { armazenamento: new ArmazenamentoNucleoBanco(banco, [Itens, Log]), idDe: (c) => c };
}

const ana = { email: 'ana@exemplo.local' };
const bia = { email: 'bia@exemplo.local' };

describe('tabelas sobre o banco', () => {
  it('cria a aba com as colunas de controle antes dos campos', () => {
    expect(cabecalhoDe(Itens)).toEqual([
      'id', 'versao', 'ativo', 'criado_em', 'criado_por', 'atualizado_em', 'atualizado_por', 'nome', 'quantidade', 'obs',
    ]);
    expect(cabecalhoDe(Log)).toEqual(['mensagem']);
  });

  it('inclui com id, versão 1 e autoria, e lê de volta convertendo os tipos', async () => {
    const p = await novas();
    const r = await inserir(p, Itens, { nome: 'Cadeira', quantidade: 3 }, ana);
    expect(r).toMatchObject({ nome: 'Cadeira', quantidade: 3, obs: null, versao: 1, ativo: true, criado_por: ana.email });
    const lido = (await lerTabela(p, Itens)).porId(r.id);
    expect(lido).toMatchObject({ nome: 'Cadeira', quantidade: 3, obs: null, versao: 1, ativo: true });
  });

  it('altera só com a versão lida e informa as colunas alteradas', async () => {
    const p = await novas();
    const r = await inserir(p, Itens, { nome: 'Cadeira', quantidade: 3 }, ana);
    const { registro, colunasAlteradas } = await atualizar(p, Itens, r.id, 1, { quantidade: 5 }, bia);
    expect(registro).toMatchObject({ quantidade: 5, versao: 2, atualizado_por: bia.email, criado_por: ana.email });
    expect(colunasAlteradas).toEqual(['quantidade']);
  });

  it('edição simultânea: a segunda gravação com versão antiga é recusada e nada é perdido', async () => {
    const p = await novas();
    const r = await inserir(p, Itens, { nome: 'Cadeira', quantidade: 3 }, ana);
    await atualizar(p, Itens, r.id, 1, { quantidade: 5 }, ana);
    await expect(atualizar(p, Itens, r.id, 1, { quantidade: 9 }, bia)).rejects.toBeInstanceOf(ErroConflito);
    expect((await lerTabela(p, Itens)).porId(r.id)).toMatchObject({ quantidade: 5, versao: 2 });
  });

  it('encerrar não apaga: o registro some dos ativos mas continua no banco', async () => {
    const p = await novas();
    const r = await inserir(p, Itens, { nome: 'Cadeira' }, ana);
    await atualizar(p, Itens, r.id, 1, { ativo: false }, ana);
    const t = await lerTabela(p, Itens);
    expect(t.ativos()).toHaveLength(0);
    expect(t.todos()).toHaveLength(1);
  });

  it('altera vários de uma vez: confere todas as versões antes e grava tudo ou nada', async () => {
    const p = await novas();
    const a = await inserir(p, Itens, { nome: 'A', quantidade: 1, obs: null }, ana);
    const b = await inserir(p, Itens, { nome: 'B', quantidade: 2, obs: null }, ana);
    await expect(
      atualizarVarios(p, Itens, [{ id: a.id, versao: 1, mudancas: { ativo: false } }, { id: b.id, versao: 9, mudancas: { ativo: false } }], bia),
    ).rejects.toBeInstanceOf(ErroConflito);
    expect((await lerTabela(p, Itens)).ativos()).toHaveLength(2);
    const r = await atualizarVarios(p, Itens, [{ id: a.id, versao: 1, mudancas: { ativo: false } }, { id: b.id, versao: 1, mudancas: { quantidade: 5 } }], bia);
    expect(r.map((x) => x.colunasAlteradas)).toEqual([['ativo'], ['quantidade']]);
    const t = await lerTabela(p, Itens);
    expect(t.ativos().map((x) => [x.nome, x.quantidade, x.versao, x.atualizado_por])).toEqual([['B', 5, 2, 'bia@exemplo.local']]);
    expect(t.todos()).toHaveLength(2);
  });

  it('tabela somente inclusão não aceita alteração', async () => {
    const p = await novas();
    await inserir(p, Log, { mensagem: 'oi' }, ana);
    expect((await lerTabela(p, Log)).todos()).toEqual([{ mensagem: 'oi' }]);
    await expect(atualizar(p, Log as never, 'x', 1, {}, ana)).rejects.toThrow(/somente inclusão/);
  });

  it('lê várias tabelas do mesmo esquema numa chamada só', async () => {
    const p = await novas();
    let chamadas = 0;
    const original = p.armazenamento.lerAbas.bind(p.armazenamento);
    p.armazenamento.lerAbas = async (pl, abas) => {
      chamadas++;
      return original(pl, abas);
    };
    const [itens, log] = await lerTabelas(p, [Itens, Log] as const);
    expect(itens.todos()).toEqual([]);
    expect(log.todos()).toEqual([]);
    expect(chamadas).toBe(1);
  });
});
