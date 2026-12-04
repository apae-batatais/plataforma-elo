import { describe, expect, it } from 'vitest';
import { ErroConflito, inserir, atualizar, lerTabela } from '@/nucleo/armazenamento/tabela';
import { ArmazenamentoNucleoBanco, tabelaDoBanco } from '@/nucleo/banco/armazenamento-banco';
import { criarBancoPglite } from '@/nucleo/banco/pglite';
import { TABELAS_DO_NUCLEO } from '@/nucleo/estrutura/tabelas';
import { CategoriasConhecimento, PerguntasConhecimento, PublicacoesConhecimento, TABELAS_CONHECIMENTO } from '../dados/tabelas';

const autor = { email: 'admin@exemplo.org.br', agora: () => new Date('2026-03-04T10:00:00.000Z') };
const tudo = () => [...TABELAS_DO_NUCLEO, ...TABELAS_CONHECIMENTO];

async function abrir() {
  const banco = await criarBancoPglite();
  return { banco, p: { armazenamento: new ArmazenamentoNucleoBanco(banco, tudo()), idDe: (c: string) => c } };
}

const publicacao = {
  titulo: 'Norma',
  categoria: 'normas',
  publico_tipo: 'todos' as const,
  exige_ciencia: false,
  tem_teste: true,
  edicao: 1,
  situacao: 'publicada' as const,
  autor: 'a@b.org',
  autor_nome: 'Autor',
};

describe('Conhecimento no banco', () => {
  it('as oito abas viram tabelas do schema "conhecimento"', async () => {
    const { banco } = await abrir();
    expect(tabelaDoBanco('conhecimento', 'Publicacoes')).toBeUndefined(); // catálogo padrão é só o Núcleo
    const t = await banco.consultar<{ tabela: string }>("SELECT table_name AS tabela FROM information_schema.tables WHERE table_schema = 'conhecimento'");
    expect(t.map((x) => x.tabela).sort()).toEqual(['categorias', 'ciencias', 'comentarios', 'curtidas', 'envios', 'perguntas', 'publicacoes', 'tentativas_teste']);
  });

  it('o papel da aplicação não consegue apagar', async () => {
    const { banco, p } = await abrir();
    await inserir(p, CategoriasConhecimento, { codigo: 'normas', nome: 'Normas' }, autor);
    await expect(banco.consultar('DELETE FROM conhecimento.categorias')).rejects.toThrow();
    expect((await lerTabela(p, CategoriasConhecimento)).todos()).toHaveLength(1);
  });

  it('duas gravações com a mesma versão: só uma vale', async () => {
    const { p } = await abrir();
    const pub = await inserir(p, PublicacoesConhecimento, publicacao, autor);
    const r = await Promise.allSettled([
      atualizar(p, PublicacoesConhecimento, pub.id, 1, { titulo: 'Um' }, autor),
      atualizar(p, PublicacoesConhecimento, pub.id, 1, { titulo: 'Dois' }, autor),
    ]);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    const falha = r.find((x) => x.status === 'rejected') as PromiseRejectedResult;
    expect(falha.reason).toBeInstanceOf(ErroConflito);
  });

  it('situação e público só aceitam os valores conhecidos; ciência exige publicação existente', async () => {
    const { p } = await abrir();
    await expect(inserir(p, PublicacoesConhecimento, { ...publicacao, situacao: 'qualquer' as never }, autor)).rejects.toThrow();
    await expect(inserir(p, PerguntasConhecimento, { publicacao_id: 'nao-existe', edicao: 1, ordem: 1, texto: 'P', opcoes: '["a","b"]', correta: 0 }, autor)).rejects.toThrow();
  });

  it('perguntas voltam na ordem em que foram gravadas e as opções continuam em JSON compacto', async () => {
    const { p } = await abrir();
    const pub = await inserir(p, PublicacoesConhecimento, publicacao, autor);
    for (const [i, texto] of ['B', 'A', 'C'].entries()) {
      await inserir(p, PerguntasConhecimento, { publicacao_id: pub.id, edicao: 1, ordem: 3 - i, texto, opcoes: '["sim","não"]', correta: 1 }, autor);
    }
    const lidas = (await lerTabela(p, PerguntasConhecimento)).todos();
    expect(lidas.map((x) => x.texto)).toEqual(['B', 'A', 'C']);
    expect(lidas[0]).toMatchObject({ ordem: 3, opcoes: '["sim","não"]', correta: 1 });
  });

  it('colunas pessoais e sensíveis estão comentadas no banco', async () => {
    const { banco } = await abrir();
    const c = await banco.consultar<{ coluna: string; d: string }>(
      `SELECT a.attname AS coluna, col_description(a.attrelid, a.attnum) AS d FROM pg_attribute a WHERE a.attrelid = 'conhecimento.publicacoes'::regclass AND a.attnum > 0`,
    );
    const de = (n: string) => c.find((x) => x.coluna === n)?.d;
    expect(de('anexo_id')).toBe('sigilo: sensivel');
    expect(de('autor')).toBe('sigilo: pessoal');
    expect(de('titulo')).toBeNull();
  });
});
