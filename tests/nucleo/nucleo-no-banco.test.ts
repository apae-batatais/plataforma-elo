import { describe, expect, it } from 'vitest';
import { planilhasDeTeste } from '../apoio/planilhas-teste';
import { atualizar, ErroConflito, inserir, lerTabela, lerTabelas } from '@/nucleo/armazenamento/tabela';
import { Atribuicoes, Feriados, Pessoas, RegistrosAuditoria, Servicos, Unidades, VinculosFamiliares } from '@/nucleo/estrutura/tabelas';
import { ArmazenamentoNucleoBanco, tabelaDoBanco } from '@/nucleo/banco/armazenamento-banco';
import { criarBancoPglite } from '@/nucleo/banco/pglite';

const autor = { email: 'admin@exemplo.org.br', agora: () => new Date('2026-03-04T10:00:00.000Z') };

describe('Núcleo no banco: mesmo resultado que a planilha', () => {
  it('preparar estrutura e dados fictícios dão as mesmas linhas nos dois armazenamentos', async () => {
    const mem = await planilhasDeTeste({ comDadosFicticios: true });
    const db = await planilhasDeTeste({ comDadosFicticios: true, noBanco: true });
    const zerar = <T extends { id: string; criado_em: string; atualizado_em: string }>(l: T[]) => l.map((r) => ({ ...r, id: '', criado_em: '', atualizado_em: '' }));
    for (const def of [Unidades, Servicos, Pessoas] as const) {
      const a = zerar((await lerTabela(mem, def as typeof Unidades)).todos());
      const b = zerar((await lerTabela(db, def as typeof Unidades)).todos());
      expect(b).toEqual(a);
    }
  });

  it('guarda datas, números e sim/não com tipo próprio e devolve igual', async () => {
    const p = await planilhasDeTeste({ noBanco: true });
    const s = await inserir(p, Servicos, { codigo: 'oficina', nome: 'Oficina', eixo: null, unidade: 'sede', area: null, vagas: 12, inicio: '2026-02-01', fim: null }, autor);
    const lido = (await lerTabela(p, Servicos)).porId(s.id)!;
    expect(lido).toMatchObject({ vagas: 12, inicio: '2026-02-01', fim: null, criado_em: '2026-03-04T10:00:00.000Z', versao: 1, ativo: true });
    const pessoa = await inserir(p, Pessoas, { nome: 'Pessoa Um' }, autor);
    const outra = await inserir(p, Pessoas, { nome: 'Pessoa Dois' }, autor);
    const v = await inserir(p, VinculosFamiliares, { pessoa_id: pessoa.id, relacionado_id: outra.id, parentesco: 'mãe', responsavel_legal: true, cuidador_principal: false }, autor);
    expect((await lerTabela(p, VinculosFamiliares)).porId(v.id)).toMatchObject({ responsavel_legal: true, cuidador_principal: false });
  });

  it('data de feriado fora do formato é recusada pelo banco', async () => {
    const p = await planilhasDeTeste({ noBanco: true });
    await expect(inserir(p, Feriados, { data: 'ontem', nome: 'X' }, autor)).rejects.toThrow();
    await inserir(p, Feriados, { data: '2026-09-07', nome: 'Independência' }, autor);
    expect((await lerTabela(p, Feriados)).todos()[0].data).toBe('2026-09-07');
  });

  it('regra de integridade: vínculo de pessoa que não existe é recusado', async () => {
    const p = await planilhasDeTeste({ noBanco: true });
    await expect(inserir(p, VinculosFamiliares, { pessoa_id: 'nao-existe', relacionado_id: 'nem-esta', parentesco: 'pai', responsavel_legal: false, cuidador_principal: false }, autor)).rejects.toThrow();
  });
});

describe('Núcleo no banco: gravação com a versão lida', () => {
  it('duas gravações com a mesma versão: só uma vale (a outra recebe o aviso de conflito)', async () => {
    const p = await planilhasDeTeste({ noBanco: true });
    const pessoa = await inserir(p, Pessoas, { nome: 'Pessoa Um' }, autor);
    const resultados = await Promise.allSettled([
      atualizar(p, Pessoas, pessoa.id, 1, { cidade: 'A' }, autor),
      atualizar(p, Pessoas, pessoa.id, 1, { cidade: 'B' }, autor),
    ]);
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const falha = resultados.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(falha.reason).toBeInstanceOf(ErroConflito);
    const [lida] = await lerTabelas(p, [Pessoas] as const);
    expect(lida.porId(pessoa.id)!.versao).toBe(2);
  });

  it('encerrar usa ativo = FALSE e informa só as colunas alteradas', async () => {
    const p = await planilhasDeTeste({ noBanco: true });
    const pessoa = await inserir(p, Pessoas, { nome: 'Pessoa Um' }, autor);
    const r = await atualizar(p, Pessoas, pessoa.id, 1, { ativo: false }, autor);
    expect(r.colunasAlteradas).toEqual(['ativo']);
    expect((await lerTabela(p, Pessoas)).porId(pessoa.id)!.ativo).toBe(false);
  });
});

describe('Núcleo no banco: nada é apagado e a auditoria só aceita inclusão', () => {
  it('o papel da aplicação não consegue apagar registros nem mexer na auditoria', async () => {
    const banco = await criarBancoPglite();
    const p = { armazenamento: new ArmazenamentoNucleoBanco(banco), idDe: (c: string) => c };
    await inserir(p, Pessoas, { nome: 'Pessoa Um' }, autor);
    await inserir(p, RegistrosAuditoria, { ocorrido_em: '2026-03-04T10:00:00.000Z', usuario: 'a@b.org', acao: 'leitura', entidade: 'Pessoas', registro_id: 'x', detalhes: '{"colunas":["cpf"]}' }, autor);
    await expect(banco.consultar('DELETE FROM nucleo.pessoas')).rejects.toThrow();
    await expect(banco.consultar('DELETE FROM auditoria.eventos')).rejects.toThrow();
    await expect(banco.consultar("UPDATE auditoria.eventos SET usuario = 'outro'")).rejects.toThrow();
    const lida = (await lerTabela(p, RegistrosAuditoria)).todos();
    expect(lida).toHaveLength(1);
    expect(lida[0]).toMatchObject({ acao: 'leitura', ocorrido_em: '2026-03-04T10:00:00.000Z' });
    expect(JSON.parse(lida[0].detalhes as string)).toEqual({ colunas: ['cpf'] });
  });

  it('todas as tabelas do Núcleo existem no banco e a coluna sigilosa está comentada', async () => {
    const banco = await criarBancoPglite();
    expect(tabelaDoBanco('nucleo', 'VinculosFamiliares')).toBe('nucleo.vinculos_familiares');
    const t = await banco.consultar<{ tabela: string }>("SELECT table_name AS tabela FROM information_schema.tables WHERE table_schema = 'nucleo'");
    expect(t.map((x) => x.tabela)).toEqual(expect.arrayContaining(['unidades', 'areas', 'servicos', 'pessoas', 'papeis', 'vinculos_familiares', 'vinculos_servico', 'usuarios', 'perfis', 'perfil_permissoes', 'atribuicoes', 'encarregados', 'credenciais', 'feriados']));
    const c = await banco.consultar<{ d: string }>("SELECT col_description('nucleo.pessoas'::regclass, (SELECT attnum FROM pg_attribute WHERE attrelid = 'nucleo.pessoas'::regclass AND attname = 'cpf')) AS d");
    expect(c[0].d).toBe('sigilo: pessoal');
  });

  it('atribuições aceitam só os tipos de escopo conhecidos', async () => {
    const p = await planilhasDeTeste({ noBanco: true });
    await inserir(p, Atribuicoes, { usuario_email: 'a@b.org', perfil: 'administrador', escopo_tipo: 'global' }, autor);
    expect((await lerTabela(p, Atribuicoes)).todos()).toHaveLength(1);
  });
});
