import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { bancoDeTeste } from '../apoio/banco-teste';
import type { Banco } from '@/nucleo/banco/banco';
import { aplicarMigracoes, lerMigracoes, migracoesDoNucleo, migracoesPendentes } from '@/nucleo/banco/migracoes';
import { atualizarRegistro, inserirRegistro } from '@/nucleo/banco/registros';
import { registrarEvento } from '@/nucleo/banco/auditoria';
import { cifrarConexao, decifrarConexao } from '@/nucleo/banco/conexao';
import { ErroConflito, ErroNaoEncontrado } from '@/nucleo/armazenamento/tabela';

const TABELA_TESTE = {
  nome: 'tabela_teste',
  sql: `CREATE TABLE nucleo.itens (
    id text PRIMARY KEY, versao integer NOT NULL, ativo boolean NOT NULL,
    criado_em timestamptz NOT NULL, criado_por text NOT NULL, atualizado_em timestamptz NOT NULL, atualizado_por text NOT NULL,
    nome text NOT NULL, telefone text, valor numeric(14,2));`,
};
const autor = { email: 'a@exemplo.org' };
let banco: Banco | undefined;
afterEach(async () => {
  await banco?.fechar();
  banco = undefined;
});

describe('banco: migrações', () => {
  it('aplica todas num banco vazio, uma vez, e registra', async () => {
    banco = await bancoDeTeste();
    const feitas = await banco.consultar<{ numero: number }>('SELECT numero FROM nucleo.migracoes_aplicadas ORDER BY numero');
    expect(feitas.map((l) => l.numero)).toEqual(migracoesDoNucleo().map((m) => m.numero));
    expect(await migracoesPendentes(banco)).toEqual([]);
    expect(await aplicarMigracoes(banco)).toEqual([]);
  });

  it('cria os schemas e as tabelas esperados', async () => {
    banco = await bancoDeTeste();
    const t = await banco.consultar<{ t: string }>(
      `SELECT table_schema || '.' || table_name AS t FROM information_schema.tables WHERE table_schema IN ('nucleo','auditoria') ORDER BY 1`,
    );
    expect(t.map((l) => l.t)).toEqual([
      'auditoria.eventos',
      ...['areas', 'atribuicoes', 'credenciais', 'encarregados', 'feriados', 'migracoes_aplicadas', 'papeis', 'perfil_permissoes', 'perfis', 'pessoas', 'servicos', 'unidades', 'usuarios', 'vinculos_familiares', 'vinculos_servico'].map((n) => `nucleo.${n}`),
    ]);
  });

  it('migração nova entra depois; as pendentes aparecem até serem aplicadas', async () => {
    banco = await bancoDeTeste();
    const todas = [...migracoesDoNucleo(), { numero: migracoesDoNucleo().length + 1, ...TABELA_TESTE }];
    expect(await migracoesPendentes(banco, todas)).toEqual([todas.length]);
    expect(await aplicarMigracoes(banco, todas)).toEqual([todas.length]);
    expect(await migracoesPendentes(banco, todas)).toEqual([]);
  });

  it('migração com erro não deixa nada pela metade', async () => {
    banco = await bancoDeTeste();
    const n = migracoesDoNucleo().length;
    const ruim = { numero: n + 1, nome: 'ruim', sql: 'CREATE TABLE nucleo.metade (id int); SELECT * FROM nao_existe;' };
    await expect(aplicarMigracoes(banco, [...migracoesDoNucleo(), ruim])).rejects.toThrow();
    const r = await banco.consultar(`SELECT to_regclass('nucleo.metade') AS t`);
    expect(r[0].t).toBeNull();
    expect(await migracoesPendentes(banco, [...migracoesDoNucleo(), ruim])).toEqual([n + 1]);
  });

  it('recusa arquivos fora do padrão ou fora de sequência', () => {
    const pasta = mkdtempSync(path.join(tmpdir(), 'mig-'));
    writeFileSync(path.join(pasta, '0001_a.sql'), 'SELECT 1;');
    writeFileSync(path.join(pasta, '0003_c.sql'), 'SELECT 1;');
    expect(() => lerMigracoes(pasta)).toThrow(/sequência/);
    const outra = mkdtempSync(path.join(tmpdir(), 'mig-'));
    writeFileSync(path.join(outra, 'qualquer.sql'), 'SELECT 1;');
    expect(() => lerMigracoes(outra)).toThrow(/padrão/);
  });
});

describe('banco: nada é apagado', () => {
  it('o papel da aplicação não consegue apagar registros', async () => {
    banco = await bancoDeTeste({ migracoesExtras: [TABELA_TESTE] });
    const r = await inserirRegistro(banco, 'nucleo.itens', { nome: 'um' }, autor);
    await expect(banco.consultar('DELETE FROM nucleo.itens WHERE id = $1', [r.id])).rejects.toThrow(/permission denied/);
    await expect(banco.consultar('TRUNCATE nucleo.itens')).rejects.toThrow(/permission denied/);
    expect(await banco.consultar('SELECT id FROM nucleo.itens')).toHaveLength(1);
  });

  it('o registro é encerrado com ativo = FALSE', async () => {
    banco = await bancoDeTeste({ migracoesExtras: [TABELA_TESTE] });
    const r = await inserirRegistro(banco, 'nucleo.itens', { nome: 'um' }, autor);
    const { registro, colunasAlteradas } = await atualizarRegistro(banco, 'nucleo.itens', r.id, r.versao, { ativo: false }, autor);
    expect(registro.ativo).toBe(false);
    expect(colunasAlteradas).toEqual(['ativo']);
  });
});

describe('banco: gravação com a versão lida', () => {
  it('inclui com versão 1 e altera subindo a versão; devolve só os nomes das colunas alteradas', async () => {
    banco = await bancoDeTeste({ migracoesExtras: [TABELA_TESTE] });
    const r = await inserirRegistro(banco, 'nucleo.itens', { nome: 'um', telefone: '1' }, autor);
    expect(r.versao).toBe(1);
    const a = await atualizarRegistro(banco, 'nucleo.itens', r.id, 1, { telefone: '2', nome: 'um' }, autor);
    expect(a.registro.versao).toBe(2);
    expect(a.colunasAlteradas).toEqual(['telefone']);
  });

  it('com duas gravações da mesma versão, só uma vale', async () => {
    banco = await bancoDeTeste({ migracoesExtras: [TABELA_TESTE] });
    const r = await inserirRegistro(banco, 'nucleo.itens', { nome: 'um' }, autor);
    const resultados = await Promise.allSettled([
      atualizarRegistro(banco, 'nucleo.itens', r.id, 1, { nome: 'dois' }, autor),
      atualizarRegistro(banco, 'nucleo.itens', r.id, 1, { nome: 'três' }, autor),
    ]);
    expect(resultados.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    const falha = resultados.find((x) => x.status === 'rejected') as PromiseRejectedResult;
    expect(falha.reason).toBeInstanceOf(ErroConflito);
    expect(falha.reason.message).toMatch(/alterado por outra pessoa/);
  });

  it('registro inexistente dá erro de não encontrado', async () => {
    banco = await bancoDeTeste({ migracoesExtras: [TABELA_TESTE] });
    await expect(atualizarRegistro(banco, 'nucleo.itens', 'nao-existe', 1, { nome: 'x' }, autor)).rejects.toBeInstanceOf(ErroNaoEncontrado);
  });

  it('recusa nome de tabela ou coluna fora do padrão e colunas de controle', async () => {
    banco = await bancoDeTeste({ migracoesExtras: [TABELA_TESTE] });
    await expect(inserirRegistro(banco, 'nucleo.itens; DROP TABLE x', { nome: 'a' }, autor)).rejects.toThrow();
    await expect(inserirRegistro(banco, 'nucleo.itens', { 'nome" = 1 --': 'a' }, autor)).rejects.toThrow(/Nome inválido/);
    await expect(inserirRegistro(banco, 'nucleo.itens', { versao: 9 }, autor)).rejects.toThrow(/controle/);
  });

  it('transação desfaz tudo se algo falhar', async () => {
    banco = await bancoDeTeste({ migracoesExtras: [TABELA_TESTE] });
    await expect(
      banco.transacao(async (tx) => {
        await inserirRegistro(tx, 'nucleo.itens', { nome: 'a' }, autor);
        throw new Error('falhou');
      }),
    ).rejects.toThrow('falhou');
    expect(await banco.consultar('SELECT id FROM nucleo.itens')).toHaveLength(0);
  });

  it('as restrições do banco protegem a integridade (NOT NULL)', async () => {
    banco = await bancoDeTeste({ migracoesExtras: [TABELA_TESTE] });
    await expect(inserirRegistro(banco, 'nucleo.itens', { nome: null }, autor)).rejects.toThrow();
  });
});

describe('banco: auditoria somente inclusão', () => {
  it('inclui e lê, mas não altera nem apaga', async () => {
    banco = await bancoDeTeste();
    await registrarEvento(banco, { usuario: 'a@exemplo.org', acao: 'alteracao', entidade: 'pessoas', registroId: 'p1', detalhes: { colunas: ['telefone'] } });
    const l = await banco.consultar<{ detalhes: { colunas: string[] } }>('SELECT detalhes FROM auditoria.eventos');
    expect(l).toHaveLength(1);
    expect(l[0].detalhes).toEqual({ colunas: ['telefone'] });
    await expect(banco.consultar(`UPDATE auditoria.eventos SET usuario = 'x'`)).rejects.toThrow(/permission denied/);
    await expect(banco.consultar('DELETE FROM auditoria.eventos')).rejects.toThrow(/permission denied/);
  });

  it('só aceita as ações conhecidas', async () => {
    banco = await bancoDeTeste();
    await expect(
      banco.consultar(`INSERT INTO auditoria.eventos (ocorrido_em, usuario, acao, entidade) VALUES (now(), 'a', 'apagou', 'x')`),
    ).rejects.toThrow();
  });

  it('a aplicação não cria nem altera tabelas (só o papel de migração)', async () => {
    banco = await bancoDeTeste();
    await expect(banco.consultar('CREATE TABLE nucleo.solta (id int)')).rejects.toThrow(/permission denied/);
  });
});

describe('banco: conexão cifrada', () => {
  const segredo = 'x'.repeat(40);
  const conexao = { aplicacao: 'postgres://elo_app:senha@host/db', migracao: 'postgres://migra:senha@host/db' };

  it('cifra e decifra, e o texto cifrado não mostra o endereço', () => {
    const c = cifrarConexao('inst-1', conexao, segredo);
    expect(c).not.toContain('postgres');
    expect(c).not.toContain('senha');
    expect(decifrarConexao('inst-1', c, segredo)).toEqual(conexao);
  });

  it('valor copiado para outra instituição não decifra', () => {
    const c = cifrarConexao('inst-1', conexao, segredo);
    expect(() => decifrarConexao('inst-2', c, segredo)).toThrow(/Não foi possível ler/);
  });

  it('a mensagem de erro nunca cita o endereço', () => {
    try {
      decifrarConexao('inst-1', 'lixo', segredo);
    } catch (e) {
      expect(String(e)).not.toContain('postgres');
    }
  });
});
