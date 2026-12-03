/**
 * Rede no banco (ADR-042, entrega 3): o cadastro das instituições mora no Postgres da Operadora e a Administração
 * da rede cria e atualiza o banco de cada instituição. Só quem administra a rede faz; auditoria só com colunas.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ErroPermissao } from '@/nucleo/acesso/autorizador';
import { lerTabela, type Planilhas } from '@/nucleo/armazenamento/tabela';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { fabricaDeDemonstracao } from '@/nucleo/banco/fabrica-demonstracao';
import { migracoesDaRede, type Migracao } from '@/nucleo/banco/migracoes';
import { criarBancoPglite } from '@/nucleo/banco/pglite';
import { RegistrosAuditoria } from '@/nucleo/estrutura/tabelas';
import { atualizarBancoDaInstituicaoNaRede, criarBancoDaInstituicaoNaRede, situacaoDoBancoDaInstituicao } from '@/nucleo/rede/banco-da-instituicao';
import { autorizadorDaRede, ErroRede, instituicoesCadastradas, mudarSituacao, painelDaRede, salvarInstituicao, TABELAS_DA_REDE } from '@/nucleo/rede/rede';

const ID = (n: number) => `1${String(n).repeat(25)}AbC`;
const dados = {
  codigo: 'exemplo',
  nome: 'Instituição Exemplo',
  dominio: 'exemplo.org.br',
  enderecos: ['elo.exemplo.org.br'],
  planilhas: { nucleo: ID(1), auditoria: ID(2) },
  administradoresIniciais: ['ti@exemplo.org.br'],
  unidades: [{ codigo: 'sede', nome: 'Sede' }],
};

let rede: Planilhas;
const operadora = () => autorizadorDaRede(rede, 'rede@operadora.org', ['rede@operadora.org']);

beforeAll(() => {
  process.env.ELO_CHAVE_CREDENCIAIS = 'chave-de-teste-com-mais-de-32-caracteres-ok';
});

beforeEach(async () => {
  const banco = await criarBancoPglite({ migracoes: migracoesDaRede() });
  rede = { armazenamento: new ArmazenamentoNucleoBanco(banco, TABELAS_DA_REDE), idDe: (c) => c };
});

describe('cadastro da rede no banco', () => {
  it('cadastra, lista e muda a situação como na planilha', async () => {
    const quem = await operadora();
    const id = await salvarInstituicao(rede, quem, dados);
    expect((await instituicoesCadastradas(rede)).map((i) => i.codigo)).toEqual(['exemplo']);
    const { instituicoes } = await painelDaRede(rede, quem);
    await mudarSituacao(rede, quem, id, instituicoes[0].versao, 'ativa');
    expect((await instituicoesCadastradas(rede))[0].situacao).toBe('ativa');
  });

  it('o código da instituição é único no banco (a regra da aplicação e a trava do banco)', async () => {
    const quem = await operadora();
    await salvarInstituicao(rede, quem, dados);
    await expect(salvarInstituicao(rede, quem, { ...dados, dominio: 'outro.org.br', enderecos: [], administradoresIniciais: [] })).rejects.toThrow(/código/);
  });
});

describe('criar e atualizar o banco da instituição', () => {
  it('cria o banco, grava só a conexão cifrada e audita as colunas, nunca o endereço', async () => {
    const quem = await operadora();
    const fabrica = fabricaDeDemonstracao();
    const id = await salvarInstituicao(rede, quem, dados);
    expect(await situacaoDoBancoDaInstituicao(rede, quem, fabrica, id)).toEqual({ situacao: 'sem_banco' });

    const r = await criarBancoDaInstituicaoNaRede(rede, quem, fabrica, id);
    expect(r.migracoesAplicadas.length).toBeGreaterThan(0);
    const [inst] = await instituicoesCadastradas(rede);
    expect(inst.bancoProjeto).toBe('demo-elo-exemplo');
    expect(inst.bancoConexao).toMatch(/^v1\./);
    expect(inst.bancoConexao).not.toContain('postgres');
    expect(await situacaoDoBancoDaInstituicao(rede, quem, fabrica, id)).toEqual({ situacao: 'em_dia' });

    const auditoria = JSON.stringify((await lerTabela(rede, RegistrosAuditoria)).todos());
    expect(auditoria).toContain('banco_projeto');
    expect(auditoria).not.toContain(inst.bancoConexao!);
    expect(auditoria).not.toContain('elo_app');
  });

  it('criar de novo não duplica o projeto nem repete migração', async () => {
    const quem = await operadora();
    const fabrica = fabricaDeDemonstracao();
    const id = await salvarInstituicao(rede, quem, dados);
    await criarBancoDaInstituicaoNaRede(rede, quem, fabrica, id);
    const [antes] = await instituicoesCadastradas(rede);
    const segunda = await criarBancoDaInstituicaoNaRede(rede, quem, fabrica, id);
    expect(segunda.migracoesAplicadas).toEqual([]);
    expect(fabrica.projetosCriados).toHaveLength(1);
    expect((await instituicoesCadastradas(rede))[0].bancoConexao).toBe(antes.bancoConexao);
  });

  it('atualizar sem banco criado pede para criar antes; com banco em dia não aplica nada', async () => {
    const quem = await operadora();
    const fabrica = fabricaDeDemonstracao();
    const id = await salvarInstituicao(rede, quem, dados);
    await expect(atualizarBancoDaInstituicaoNaRede(rede, quem, fabrica, id)).rejects.toThrow(/Criar banco/);
    await criarBancoDaInstituicaoNaRede(rede, quem, fabrica, id);
    expect((await atualizarBancoDaInstituicaoNaRede(rede, quem, fabrica, id)).migracoesAplicadas).toEqual([]);
  });

  it('só a Administração da rede cria, atualiza e confere o banco', async () => {
    const fabrica = fabricaDeDemonstracao();
    const id = await salvarInstituicao(rede, await operadora(), dados);
    const estranho = await autorizadorDaRede(rede, 'alguem@exemplo.org.br', ['rede@operadora.org']);
    await expect(criarBancoDaInstituicaoNaRede(rede, estranho, fabrica, id)).rejects.toBeInstanceOf(ErroPermissao);
    await expect(atualizarBancoDaInstituicaoNaRede(rede, estranho, fabrica, id)).rejects.toBeInstanceOf(ErroPermissao);
    await expect(situacaoDoBancoDaInstituicao(rede, estranho, fabrica, id)).rejects.toBeInstanceOf(ErroPermissao);
    expect(fabrica.projetosCriados).toHaveLength(0);
  });

  it('instituição que não existe: mensagem em português, sem criar projeto', async () => {
    const fabrica = fabricaDeDemonstracao();
    await expect(criarBancoDaInstituicaoNaRede(rede, await operadora(), fabrica, 'nao-existe')).rejects.toBeInstanceOf(ErroRede);
    expect(fabrica.projetosCriados).toHaveLength(0);
  });
});

describe('migrações da rede', () => {
  it('são numeradas em sequência e criam as tabelas da rede', () => {
    const lista: Migracao[] = migracoesDaRede();
    expect(lista.map((m) => m.numero)).toEqual(lista.map((_, i) => i + 1));
  });
});
