import { beforeEach, describe, expect, it } from 'vitest';
import { lerTabela, type Dados } from '@/nucleo/dados/tabela';
import { comRegistroDeAcessos, contagemDeAcessos, MENSAGEM_FALHA_REGISTRO, encerrarAcesso, instituicoesPossiveis, registrarAcesso } from '@/nucleo/rede/acessos';
import { autorizadorDaRede, instituicoesCadastradas, painelDaRede, salvarInstituicao, type DadosInstituicao } from '@/nucleo/rede/rede';
import { Acessos } from '@/nucleo/rede/tabelas';
import { RegistrosAuditoria } from '@/nucleo/estrutura/tabelas';
import { redeDeTeste } from '../apoio/rede-teste';

let rede: Dados;
const operadora = () => autorizadorDaRede(rede, 'rede@operadora.org', ['rede@operadora.org']);
const PASTA = (c: string) => `https://drive.google.com/drive/folders/pasta${c.repeat(20)}`;
const dados = (codigo: string, extra: Partial<DadosInstituicao> = {}): DadosInstituicao => ({
  codigo,
  nome: `Instituição ${codigo}`,
  dominio: `${codigo}.org.br`,
  administradoresIniciais: [],
  unidades: [{ codigo: 'sede', nome: 'Sede' }],
  pasta: PASTA(codigo[0].toUpperCase()),
  ...extra,
});

beforeEach(async () => {
  rede = await redeDeTeste();
});

async function ativas() {
  const op = await operadora();
  await salvarInstituicao(rede, op, dados('alfa'));
  await salvarInstituicao(rede, op, dados('beta', { entradaPorDominio: false, dominio: '' }));
  const todas = await instituicoesCadastradas(rede);
  return todas.map((i) => ({ ...i, situacao: 'ativa' as const }));
}

describe('registro central de acessos (ADR-052)', () => {
  it('entrada pelo domínio só vale com o hd do Google igual ao domínio', async () => {
    const insts = await ativas();
    expect((await instituicoesPossiveis(rede, insts, 'ana@alfa.org.br', 'alfa.org.br')).map((i) => i.codigo)).toEqual(['alfa']);
    expect(await instituicoesPossiveis(rede, insts, 'ana@alfa.org.br', undefined)).toEqual([]);
    expect(await instituicoesPossiveis(rede, insts, 'ana@alfa.org.br', 'outro.org.br')).toEqual([]);
  });

  it('com a entrada pelo domínio desligada, só o registro vale (administrador inicial de conta pessoal)', async () => {
    const op = await operadora();
    await salvarInstituicao(rede, op, dados('gama', { dominio: '', entradaPorDominio: false, administradoresIniciais: ['Chefe@gmail.com'] }));
    const insts = (await instituicoesCadastradas(rede)).map((i) => ({ ...i, situacao: 'ativa' as const }));
    expect((await instituicoesPossiveis(rede, insts, 'chefe@gmail.com', undefined)).map((i) => i.codigo)).toEqual(['gama']);
    expect(await instituicoesPossiveis(rede, insts, 'outra@gmail.com', undefined)).toEqual([]);
  });

  it('um e-mail pode ter mais de uma instituição; ordenadas por nome; suspensas não aparecem', async () => {
    const insts = await ativas();
    await registrarAcesso(rede, 'admin@alfa.org.br', 'duas@x.org', 'beta', 'cadastro');
    await registrarAcesso(rede, 'admin@alfa.org.br', 'duas@x.org', 'alfa', 'cadastro');
    expect((await instituicoesPossiveis(rede, insts, 'duas@x.org', undefined)).map((i) => i.codigo)).toEqual(['alfa', 'beta']);
    const suspensa = insts.map((i) => (i.codigo === 'beta' ? { ...i, situacao: 'suspensa' as const } : i));
    expect((await instituicoesPossiveis(rede, suspensa, 'duas@x.org', undefined)).map((i) => i.codigo)).toEqual(['alfa']);
  });

  it('registrar duas vezes não duplica; encerrar não apaga e tira da lista', async () => {
    const insts = await ativas();
    await registrarAcesso(rede, 'a@x.org', 'Pessoa@X.org', 'beta', 'cadastro');
    await registrarAcesso(rede, 'a@x.org', 'pessoa@x.org', 'beta', 'cadastro');
    expect((await lerTabela(rede, Acessos)).ativos()).toHaveLength(1);
    await encerrarAcesso(rede, 'a@x.org', 'pessoa@x.org', 'beta');
    expect(await instituicoesPossiveis(rede, insts, 'pessoa@x.org', undefined)).toEqual([]);
    expect((await lerTabela(rede, Acessos)).todos()).toHaveLength(1);
  });

  it('salvar o cadastro grava os administradores iniciais no registro e encerra quem saiu', async () => {
    const op = await operadora();
    const id = await salvarInstituicao(rede, op, dados('delta', { administradoresIniciais: ['um@gmail.com', 'dois@gmail.com'] }));
    expect([...(await contagemDeAcessos(rede))]).toEqual([['delta', 2]]);
    const linha = (await painelDaRede(rede, op)).instituicoes.find((i) => i.id === id)!;
    await salvarInstituicao(rede, op, dados('delta', { administradoresIniciais: ['dois@gmail.com'] }), { id, versao: linha.versao });
    expect((await contagemDeAcessos(rede)).get('delta')).toBe(1);
    expect((await painelDaRede(rede, op)).instituicoes[0].acessos).toBe(1);
  });

  it('auditoria do registro tem colunas, nunca o e-mail', async () => {
    await registrarAcesso(rede, 'quem@x.org', 'segredo@x.org', 'beta', 'cadastro');
    const texto = JSON.stringify((await lerTabela(rede, RegistrosAuditoria)).todos());
    expect(texto).toContain('Acessos');
    expect(texto).not.toContain('segredo@x.org');
  });

  it('exige domínio só com a entrada pelo domínio ligada', async () => {
    const op = await operadora();
    await expect(salvarInstituicao(rede, op, dados('eps', { dominio: '' }))).rejects.toThrow(/domínio/);
    await salvarInstituicao(rede, op, dados('eps', { dominio: '', entradaPorDominio: false }));
  });

  it('só quem administra a rede cadastra', async () => {
    const intruso = await autorizadorDaRede(rede, 'x@y.org', ['rede@operadora.org']);
    await expect(salvarInstituicao(rede, intruso, dados('zeta'))).rejects.toThrow();
  });
});

describe('registro acompanhando a tela Acessos (regra 7)', () => {
  const ativos = async () => (await lerTabela(rede, Acessos)).ativos().map((a) => `${a.email}@${a.instituicao}`);

  it('conceder acesso grava o registro; a pessoa passa a ter a instituição possível', async () => {
    const insts = await ativas();
    await comRegistroDeAcessos(rede, 'alfa', 'adm@alfa.org.br', { registrar: ['Nova@Gmail.com'] }, async () => undefined);
    expect(await ativos()).toEqual(['nova@gmail.com@alfa']);
    expect((await instituicoesPossiveis(rede, insts, 'nova@gmail.com', undefined)).map((i) => i.codigo)).toEqual(['alfa']);
  });

  it('encerrar o acesso encerra a linha, sem apagar', async () => {
    await registrarAcesso(rede, 'x', 'ana@alfa.org.br', 'alfa', 'cadastro');
    await comRegistroDeAcessos(rede, 'alfa', 'adm@alfa.org.br', { encerrar: ['ana@alfa.org.br'] }, async () => undefined);
    expect(await ativos()).toEqual([]);
    expect((await lerTabela(rede, Acessos)).todos()).toHaveLength(1);
  });

  it('se a ação da instituição falha, o registro novo é desfeito (e o que já existia fica)', async () => {
    await registrarAcesso(rede, 'x', 'antiga@alfa.org.br', 'alfa', 'cadastro');
    await expect(
      comRegistroDeAcessos(rede, 'alfa', 'adm@alfa.org.br', { registrar: ['antiga@alfa.org.br', 'nova@alfa.org.br'] }, async () => {
        throw new Error('recusou');
      }),
    ).rejects.toThrow('recusou');
    expect(await ativos()).toEqual(['antiga@alfa.org.br@alfa']);
  });

  it('se o encerramento é seguido de falha da ação, o acesso volta', async () => {
    await registrarAcesso(rede, 'x', 'ana@alfa.org.br', 'alfa', 'cadastro');
    await expect(
      comRegistroDeAcessos(rede, 'alfa', 'adm@alfa.org.br', { encerrar: ['ana@alfa.org.br'] }, async () => {
        throw new Error('conflito');
      }),
    ).rejects.toThrow('conflito');
    expect(await ativos()).toEqual(['ana@alfa.org.br@alfa']);
  });

  it('se o registro falha, a ação da instituição nem roda e a mensagem é clara', async () => {
    let rodou = false;
    const quebrado = { ...rede, armazenamento: new Proxy({}, { get: () => () => Promise.reject(new Error('banco fora')) }) } as unknown as Dados;
    await expect(
      comRegistroDeAcessos(quebrado, 'alfa', 'adm@alfa.org.br', { registrar: ['a@b.com'] }, async () => {
        rodou = true;
      }),
    ).rejects.toThrow(MENSAGEM_FALHA_REGISTRO);
    expect(rodou).toBe(false);
  });

  it('a Administração da rede só vê contagens, nunca os e-mails do registro', async () => {
    await ativas();
    await registrarAcesso(rede, 'x', 'ana@gmail.com', 'alfa', 'cadastro');
    const painel = JSON.stringify(await painelDaRede(rede, await operadora()));
    expect(painel).not.toContain('ana@gmail.com');
    expect((await contagemDeAcessos(rede)).get('alfa')).toBe(1);
  });
});
