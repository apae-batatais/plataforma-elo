/**
 * Rede de instituições (ADR-012, entrega R2): quem administra, cadastro com
 * validações, situação, auditoria só com colunas e conferência sem ler dados.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ErroPermissao } from '@/nucleo/acesso/autorizador';
import { bancoDaInstituicaoDeTeste, redeDeTeste } from '../apoio/rede-teste';
import { lerTabela, type Planilhas } from '@/nucleo/armazenamento/tabela';
import { prepararEstrutura } from '@/nucleo/estrutura/preparar';
import { RegistrosAuditoria, Unidades } from '@/nucleo/estrutura/tabelas';
import {
  autorizadorDaRede,
  conferirInstituicao,
  incluirAdministradorRede,
  instituicoesCadastradas,
  mudarSituacao,
  painelDaRede,
  instituicoesEmVigor,
  prepararEstruturaDaInstituicao,
  retirarAdministradorRede,
  salvarInstituicao,
  type DadosInstituicao,
} from '@/nucleo/rede/rede';
import { ESTRUTURA_DOS_MODULOS } from '@/plataforma/registro-modulos';

const PASTA = (n: string) => `pasta${n.repeat(20)}`;
let rede: Planilhas;
const operadora = () => autorizadorDaRede(rede, 'rede@operadora.org', ['rede@operadora.org']);

const franca = (extra: Partial<DadosInstituicao> = {}): DadosInstituicao => ({
  codigo: 'apae-franca',
  nome: 'Apae Franca',
  nomeCompleto: 'Associação de Pais e Amigos dos Excepcionais de Franca',
  dominio: 'inst-b-exemplo.org.br',
  enderecos: ['elo.inst-b-exemplo.org.br'],
  pasta: PASTA('A'),
  administradoresIniciais: ['ti@inst-b-exemplo.org.br'],
  unidades: [{ codigo: 'sede', nome: 'Apae Franca (Sede)' }],
  ...extra,
});

beforeEach(async () => {
  rede = await redeDeTeste();
});

describe('quem administra a rede', () => {
  it('o administrador inicial da configuração e os cadastrados na planilha; mais ninguém', async () => {
    expect((await operadora()).temPermissao('rede.instituicoes.gerenciar')).toBe(true);
    const estranho = await autorizadorDaRede(rede, 'alguem@inst-b-exemplo.org.br', ['rede@operadora.org']);
    expect(estranho.temPermissao('rede.instituicoes.gerenciar')).toBe(false);
    await expect(painelDaRede(rede, estranho)).rejects.toBeInstanceOf(ErroPermissao);
    await expect(salvarInstituicao(rede, estranho, franca())).rejects.toBeInstanceOf(ErroPermissao);

    await incluirAdministradorRede(rede, await operadora(), 'operadora.org', {
      email: 'Ana@operadora.org',
      nome: 'Ana',
    });
    expect((await autorizadorDaRede(rede, 'ana@operadora.org', [])).temPermissao('rede.instituicoes.gerenciar')).toBe(true);
    await expect(
      incluirAdministradorRede(rede, await operadora(), 'operadora.org', {
        email: 'x@gmail.com',
        nome: 'X',
      }),
    ).rejects.toThrow(/Operadora/);
    const ana = (await painelDaRede(rede, await operadora())).administradores[0];
    await expect(retirarAdministradorRede(rede, await autorizadorDaRede(rede, 'ana@operadora.org', []), ana.id, ana.versao)).rejects.toThrow(/próprio acesso/);
    await retirarAdministradorRede(rede, await operadora(), ana.id, ana.versao);
    expect((await autorizadorDaRede(rede, 'ana@operadora.org', [])).temPermissao('rede.instituicoes.gerenciar')).toBe(false);
  });
});

describe('cadastro de instituições', () => {
  it('cadastra em preparação; a instituição sai igual à cadastrada para o Elo usar', async () => {
    await salvarInstituicao(rede, await operadora(), franca());
    const [i] = await instituicoesCadastradas(rede);
    expect(i).toMatchObject({
      codigo: 'apae-franca',
      nome: 'Apae Franca',
      dominio: 'inst-b-exemplo.org.br',
      enderecos: ['elo.inst-b-exemplo.org.br'],
      situacao: 'preparacao',
      pasta: PASTA('A'),
      administradoresIniciais: ['ti@inst-b-exemplo.org.br'],
      unidades: [{ codigo: 'sede', nome: 'Apae Franca (Sede)' }],
    });
  });

  it('recusa código, domínio ou endereço repetidos, pasta faltando ou repetida e administrador de outro domínio', async () => {
    const op = await operadora();
    await salvarInstituicao(rede, op, franca());
    const outra = (x: Partial<DadosInstituicao>) =>
      franca({
        codigo: 'apae-batatais',
        dominio: 'inst-a-exemplo.org.br',
        enderecos: ['elo.inst-a-exemplo.org.br'],
        pasta: PASTA('B'),
        administradoresIniciais: [],
        ...x,
      });
    await expect(salvarInstituicao(rede, op, outra({ codigo: 'apae-franca' }))).rejects.toThrow(/código/);
    await expect(salvarInstituicao(rede, op, outra({ dominio: 'inst-b-exemplo.org.br' }))).rejects.toThrow(/domínio/);
    await expect(salvarInstituicao(rede, op, outra({ enderecos: ['elo.inst-b-exemplo.org.br'] }))).rejects.toThrow(/endereço/);
    await expect(salvarInstituicao(rede, op, outra({ pasta: undefined }))).rejects.toThrow(/link da pasta/);
    await expect(salvarInstituicao(rede, op, outra({ pasta: PASTA('A') }))).rejects.toThrow(/pasta já é de outra/);
    await expect(salvarInstituicao(rede, op, outra({ administradoresIniciais: ['ti@gmail.com'] }))).rejects.toThrow(/@inst-a-exemplo.org.br/);
    await expect(salvarInstituicao(rede, op, outra({ enderecos: ['https://elo.x.org.br/'] }))).rejects.toThrow(/sem https/);
    await salvarInstituicao(rede, op, outra({}));
    expect((await instituicoesCadastradas(rede)).map((i) => i.codigo).sort()).toEqual(['apae-batatais', 'apae-franca']);
  });

  it('altera sem mudar o código; suspende e reativa sem apagar; auditoria só com colunas', async () => {
    const op = await operadora();
    const id = await salvarInstituicao(rede, op, franca());
    let linha = (await painelDaRede(rede, op)).instituicoes[0];
    await expect(
      salvarInstituicao(rede, op, franca({ codigo: 'outro' }), {
        id,
        versao: linha.versao,
      }),
    ).rejects.toThrow(/código/);
    await salvarInstituicao(rede, op, franca({ nome: 'Apae de Franca' }), {
      id,
      versao: linha.versao,
    });
    linha = (await painelDaRede(rede, op)).instituicoes[0];
    await mudarSituacao(rede, op, id, linha.versao, 'ativa');
    linha = (await painelDaRede(rede, op)).instituicoes[0];
    await mudarSituacao(rede, op, id, linha.versao, 'suspensa');
    const [i] = await instituicoesCadastradas(rede);
    expect([i.nome, i.situacao]).toEqual(['Apae de Franca', 'suspensa']);

    const auditoria = (await lerTabela(rede, RegistrosAuditoria)).todos().filter((a) => a.entidade === 'Instituicoes');
    expect(auditoria.map((a) => a.acao)).toEqual(['inclusao', 'alteracao', 'alteracao', 'alteracao']);
    expect(auditoria.some((a) => (a.detalhes ?? '').includes('Apae de Franca'))).toBe(false);
  });
});

describe('migração das variáveis para a rede', () => {
  it('as variáveis valem até a rede ter uma instituição ativa; sem variáveis, vale a rede', async () => {
    const op = await operadora();
    const variaveis = [{ codigo: 'principal', nome: 'Apae Batatais' } as never];
    const id = await salvarInstituicao(rede, op, franca());
    expect(instituicoesEmVigor(await instituicoesCadastradas(rede), variaveis)).toBe(variaveis); // só em preparação: nada muda
    expect(instituicoesEmVigor(await instituicoesCadastradas(rede), []).map((i) => i.codigo)).toEqual(['apae-franca']);
    const v = (await painelDaRede(rede, op)).instituicoes[0].versao;
    await mudarSituacao(rede, op, id, v, 'ativa');
    expect(instituicoesEmVigor(await instituicoesCadastradas(rede), variaveis).map((i) => i.codigo)).toEqual(['apae-franca']);
  });
});

describe('conferência de uma instituição', () => {
  it('aponta banco ainda não criado, configuração inicial pendente e configuração em dia, sem gravar nada', async () => {
    const op = await operadora();
    const banco = await bancoDaInstituicaoDeTeste();
    const inst = { ...(await salvarEBuscar()), situacao: 'preparacao' as const };

    // Sem banco: nada a conferir ainda.
    let c = await conferirInstituicao(op, null, inst, ESTRUTURA_DOS_MODULOS);
    expect(c.estrutura).toBe('nao_preparada');

    // Banco criado, mas sem a configuração inicial (perfis e permissões).
    c = await conferirInstituicao(op, banco, inst, ESTRUTURA_DOS_MODULOS);
    expect(c.estrutura).toBe('desatualizada');
    expect((await lerTabela(banco, Unidades)).todos()).toHaveLength(0);

    // Depois de aplicar a atualização: em dia.
    await prepararEstrutura(banco, ESTRUTURA_DOS_MODULOS);
    c = await conferirInstituicao(op, banco, inst, ESTRUTURA_DOS_MODULOS);
    expect(c.estrutura).toBe('em_dia');

    // Só a Administração da rede confere.
    await expect(conferirInstituicao(await autorizadorDaRede(rede, 'x@y.org', []), banco, inst, {})).rejects.toBeInstanceOf(ErroPermissao);
  });
});

async function salvarEBuscar() {
  const op = await operadora();
  await salvarInstituicao(rede, op, franca());
  return (await instituicoesCadastradas(rede))[0];
}

describe('aplicar a atualização pela rede', () => {
  it('grava a configuração inicial com as unidades do cadastro, repete sem mudar nada e audita nos dois lados', async () => {
    const op = await operadora();
    const id = await salvarInstituicao(rede, op, franca());
    const inst = (await instituicoesCadastradas(rede))[0];
    const banco = await bancoDaInstituicaoDeTeste();

    const r = await prepararEstruturaDaInstituicao(rede, op, banco, inst, ESTRUTURA_DOS_MODULOS, id);
    expect(r.registrosIniciais).toBeGreaterThan(0);
    expect((await lerTabela(banco, Unidades)).ativos().map((u) => u.nome)).toEqual(['Apae Franca (Sede)']);
    expect((await conferirInstituicao(op, banco, inst, ESTRUTURA_DOS_MODULOS)).estrutura).toBe('em_dia');

    // Rodar de novo não grava nem altera nada.
    const deNovo = await prepararEstruturaDaInstituicao(rede, op, banco, inst, ESTRUTURA_DOS_MODULOS, id);
    expect(deNovo.registrosIniciais).toBe(0);

    // Auditoria na rede (com o registro da instituição) e na instituição, sem valores.
    const naRede = (await lerTabela(rede, RegistrosAuditoria)).todos().filter((a) => a.acao === 'estrutura');
    expect(naRede.map((a) => a.registro_id)).toEqual([id, id]);
    const naInstituicao = (await lerTabela(banco, RegistrosAuditoria)).todos().filter((a) => a.acao === 'estrutura');
    expect(naInstituicao).toHaveLength(2);
    expect(naInstituicao.some((a) => (a.detalhes ?? '').includes('Apae Franca'))).toBe(false);
  });

  it('só a Administração da rede aplica a atualização', async () => {
    const op = await operadora();
    await salvarInstituicao(rede, op, franca());
    const inst = (await instituicoesCadastradas(rede))[0];
    const estranho = await autorizadorDaRede(rede, 'x@y.org', []);
    await expect(prepararEstruturaDaInstituicao(rede, estranho, await bancoDaInstituicaoDeTeste(), inst, {})).rejects.toBeInstanceOf(ErroPermissao);
  });
});
