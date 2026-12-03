/** "Conferir conexão com o banco": quem faz, resultados em português, nada sensível e auditoria. Neon simulado, sem chave real. */
import { beforeEach, describe, expect, it } from 'vitest';
import { Autorizador, ErroPermissao } from '@/nucleo/acesso/autorizador';
import { lerTabela, lerTabelas, type Planilhas } from '@/nucleo/armazenamento/tabela';
import { codigoDaConferencia, conferenciaDoCodigo, conferirConexaoDoBanco } from '@/nucleo/banco/conferir-conexao';
import { fabricaDeDemonstracao } from '@/nucleo/banco/fabrica-demonstracao';
import { ErroNeon, projetosNeon } from '@/nucleo/banco/neon-api';
import { criarBancoDaInstituicao, type FabricaDeBancos } from '@/nucleo/banco/provisionar';
import { Atribuicoes, PerfilPermissoes, RegistrosAuditoria, Servicos, Usuarios } from '@/nucleo/estrutura/tabelas';
import { PERMISSOES_INICIAIS } from '@/nucleo/estrutura/dados-iniciais';
import { planilhasDeTeste } from '../apoio/planilhas-teste';

const SEGREDO = 'segredo-de-teste-com-mais-de-32-caracteres-ok';
const REGIAO = 'aws-sa-east-1';
const CHAVE = 'napi_chave_secreta_de_teste';

let p: Planilhas;
async function comPerfil(email: string, perfil: string) {
  const [usuarios, atribuicoes, perfilPermissoes, servicos] = await lerTabelas(p, [Usuarios, Atribuicoes, PerfilPermissoes, Servicos] as const);
  const u = [...usuarios.ativos(), { email, pessoa_id: null, ativo: true } as never];
  const a = [...atribuicoes.ativos(), { usuario_email: email, perfil, escopo_tipo: 'global', escopo: null, inicio: null, fim: null, ativo: true } as never];
  const pp = [...perfilPermissoes.ativos(), ...PERMISSOES_INICIAIS.filter((x) => x.perfil === perfil).map((x) => ({ ...x, ativo: true }) as never)];
  return new Autorizador(email, { usuarios: u, atribuicoes: a, perfilPermissoes: pp, servicos: servicos.todos() });
}

beforeEach(async () => {
  p = await planilhasDeTeste();
  process.env.SEGREDO_CREDENCIAIS ??= SEGREDO;
});

const opcoes = { regiao: REGIAO, segredo: SEGREDO, agora: () => new Date('2026-12-03T15:30:00Z') };

/** Neon simulado: devolve o que o teste mandar, sem rede. */
function neonSimulado(resposta: (caminho: string) => { status: number; corpo?: unknown } | 'cair') {
  const buscar = (async (url: string) => {
    const r = resposta(new URL(url).pathname + new URL(url).search);
    if (r === 'cair') throw new Error('rede caiu');
    return new Response(JSON.stringify(r.corpo ?? {}), { status: r.status });
  }) as unknown as typeof fetch;
  return projetosNeon(CHAVE, REGIAO, buscar);
}

async function bancoCriado() {
  const fabrica = fabricaDeDemonstracao();
  const criado = await criarBancoDaInstituicao(fabrica, { codigo: 'exemplo' }, async () => undefined, { segredo: SEGREDO });
  return { fabrica, alvo: { codigo: 'exemplo', bancoProjeto: criado.projetoId, bancoConexao: criado.conexaoCifrada } };
}

describe('quem pode conferir', () => {
  it('só a Administração da plataforma; os demais perfis recebem erro de permissão e nada é registrado', async () => {
    const { fabrica, alvo } = await bancoCriado();
    const adm = await comPerfil('adm.teste@exemplo.local', 'administrador_plataforma');
    expect(adm.temPermissao('core.banco.conferir')).toBe(true);
    for (const perfil of ['diretoria', 'financeiro', 'coordenacao_servico', 'tecnico_avaliador', 'leitura', 'funcionario']) {
      const q = await comPerfil(`${perfil}@exemplo.local`, perfil);
      expect(q.temPermissao('core.banco.conferir')).toBe(false);
      await expect(conferirConexaoDoBanco(p, q, fabrica, alvo, opcoes)).rejects.toThrow(ErroPermissao);
    }
    const antes = (await lerTabela(p, RegistrosAuditoria)).todos().filter((r) => r.entidade === 'banco');
    expect(antes).toHaveLength(0);
  });
});

describe('resultados', () => {
  it('banco criado e em dia: "funcionando" com a região e a hora', async () => {
    const { fabrica, alvo } = await bancoCriado();
    const adm = await comPerfil('adm.teste@exemplo.local', 'administrador_plataforma');
    const r = await conferirConexaoDoBanco(p, adm, fabrica, alvo, opcoes);
    expect(r).toEqual({ resultado: 'funcionando', regiao: REGIAO, hora: '2026-12-03T15:30:00.000Z' });
  });

  it('sem banco criado: testa só a chave', async () => {
    const adm = await comPerfil('adm.teste@exemplo.local', 'administrador_plataforma');
    const r = await conferirConexaoDoBanco(p, adm, fabricaDeDemonstracao(), { codigo: 'exemplo' }, opcoes);
    expect(r.resultado).toBe('chave_funcionando');
  });

  it('chave não cadastrada, inválida, sem permissão, banco sumiu, sem resposta: cada um com o seu motivo', async () => {
    const adm = await comPerfil('adm.teste@exemplo.local', 'administrador_plataforma');
    const { fabrica, alvo } = await bancoCriado();
    const com = (projetos: FabricaDeBancos['projetos']): FabricaDeBancos => ({ ...fabrica, projetos });
    const motivo = async (f: FabricaDeBancos | null) => {
      const r = await conferirConexaoDoBanco(p, adm, f, alvo, opcoes);
      return r.resultado === 'erro' ? r : null;
    };
    expect((await motivo(null))?.motivo).toBe('chave_nao_configurada');
    expect((await motivo(com(neonSimulado(() => ({ status: 401 })))))?.motivo).toBe('chave');
    expect((await motivo(com(neonSimulado(() => ({ status: 403 })))))?.motivo).toBe('chave');
    expect((await motivo(com(neonSimulado((c) => (c.startsWith('/api/v2/projects?') ? { status: 200, corpo: { projects: [] } } : { status: 404 })))))?.motivo).toBe('banco_nao_encontrado');
    expect((await motivo(com(neonSimulado(() => 'cair'))))?.motivo).toBe('sem_resposta');
    const e = await motivo(com(neonSimulado(() => ({ status: 401 }))));
    expect(e?.mensagem).toMatch(/chave/);
    expect(e?.oQueFazer.length).toBeGreaterThan(10);
  });

  it('região diferente da combinada', async () => {
    const adm = await comPerfil('adm.teste@exemplo.local', 'administrador_plataforma');
    const { fabrica, alvo } = await bancoCriado();
    const neon = neonSimulado((c) => (c.includes('/projects/') ? { status: 200, corpo: { project: { region_id: 'aws-us-east-2' } } } : { status: 200, corpo: { projects: [] } }));
    const r = await conferirConexaoDoBanco(p, adm, { ...fabrica, projetos: neon }, alvo, opcoes);
    expect(r).toMatchObject({ resultado: 'erro', motivo: 'regiao' });
  });

  it('banco que não aceita a conexão e banco atrás do código', async () => {
    const adm = await comPerfil('adm.teste@exemplo.local', 'administrador_plataforma');
    const { fabrica, alvo } = await bancoCriado();
    const quebrada = { ...fabrica, abrir: () => { throw new Error('postgres://dono:senha@host/banco recusou'); } } as FabricaDeBancos;
    const r1 = await conferirConexaoDoBanco(p, adm, quebrada, alvo, opcoes);
    expect(r1).toMatchObject({ resultado: 'erro', motivo: 'banco' });
    expect(JSON.stringify(r1)).not.toContain('senha');
    const nova = { numero: 99, nome: 'futura', sql: 'SELECT 1' };
    const { migracoesDoNucleo } = await import('@/nucleo/banco/migracoes');
    const r2 = await conferirConexaoDoBanco(p, adm, fabrica, alvo, { ...opcoes, migracoes: [...migracoesDoNucleo(), nova] });
    expect(r2).toMatchObject({ resultado: 'erro', motivo: 'migracao_pendente' });
  });
});

describe('segredos e auditoria', () => {
  it('nem o resultado, nem a auditoria, nem o código da tela trazem a chave ou o endereço; a auditoria não guarda valores', async () => {
    const adm = await comPerfil('adm.teste@exemplo.local', 'administrador_plataforma');
    const { fabrica, alvo } = await bancoCriado();
    const ok = await conferirConexaoDoBanco(p, adm, fabrica, alvo, opcoes);
    const falha = await conferirConexaoDoBanco(p, adm, { ...fabrica, projetos: neonSimulado(() => ({ status: 401 })) }, alvo, opcoes);
    const auditoria = (await lerTabela(p, RegistrosAuditoria)).todos().filter((r) => r.entidade === 'banco');
    expect(auditoria).toHaveLength(2);
    expect(auditoria.every((r) => r.usuario === 'adm.teste@exemplo.local' && r.acao === 'estrutura')).toBe(true);
    const tudo = JSON.stringify([ok, falha, auditoria, codigoDaConferencia(ok), codigoDaConferencia(falha)]);
    for (const segredo of [CHAVE, 'postgres', 'elo_app', 'demo://', alvo.bancoConexao]) expect(tudo).not.toContain(segredo);
    expect(auditoria.map((r) => r.detalhes)).toEqual([expect.stringContaining('funcionando'), expect.stringContaining('erro:chave')]);
  });

  it('o código da tela refaz a conferência e recusa código ou hora inventados', () => {
    const hora = '2026-12-03T15:30:00.000Z';
    expect(conferenciaDoCodigo('funcionando', hora, REGIAO)).toEqual({ resultado: 'funcionando', regiao: REGIAO, hora });
    expect(conferenciaDoCodigo('erro-chave', hora, REGIAO)).toMatchObject({ resultado: 'erro', motivo: 'chave' });
    expect(conferenciaDoCodigo('erro-qualquer', hora, REGIAO)).toBeNull();
    expect(conferenciaDoCodigo('funcionando', 'não é hora', REGIAO)).toBeNull();
    expect(conferenciaDoCodigo(undefined, hora, REGIAO)).toBeNull();
  });
});

describe('API do Neon', () => {
  it('erros trazem o motivo e nunca a chave', async () => {
    for (const [status, motivo] of [[401, 'chave'], [404, 'nao_encontrado'], [500, 'outro']] as const) {
      const e = await neonSimulado(() => ({ status })).conferirChave().catch((x) => x);
      expect(e).toBeInstanceOf(ErroNeon);
      expect(e.motivo).toBe(motivo);
      expect(e.message).not.toContain(CHAVE);
    }
  });
});
