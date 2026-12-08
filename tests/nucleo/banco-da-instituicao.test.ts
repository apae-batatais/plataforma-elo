import { describe, expect, it } from 'vitest';
import { fabricaDeDemonstracao } from '@/nucleo/banco/fabrica-demonstracao';
import { decifrarConexao } from '@/nucleo/banco/conexao';
import { projetosNeon } from '@/nucleo/banco/neon-api';
import { atualizarBancoDaInstituicao, criarBancoDaInstituicao, situacaoDoBanco } from '@/nucleo/banco/provisionar';
import { migracoesDoNucleo, type Migracao } from '@/nucleo/banco/migracoes';

const SEGREDO = 'segredo-de-teste-com-mais-de-32-caracteres-ok';

describe('Banco de cada instituição: criar e atualizar', () => {
  it('cria o projeto, aplica as migrações e guarda a conexão cifrada, sem endereço em claro', async () => {
    const fabrica = fabricaDeDemonstracao();
    const guardados: string[] = [];
    const r = await criarBancoDaInstituicao(fabrica, { codigo: 'exemplo' }, async (id) => void guardados.push(id), { segredo: SEGREDO });
    expect(guardados).toEqual(['demo-elo-exemplo']);
    expect(r.migracoesAplicadas).toEqual(migracoesDoNucleo().map((m) => m.numero));
    expect(r.conexaoCifrada).not.toContain('demo-elo-exemplo');
    const c = decifrarConexao('exemplo', r.conexaoCifrada, SEGREDO);
    expect(c.aplicacao).toContain('elo_app');
    // A conexão de uma instituição não decifra em outra.
    expect(() => decifrarConexao('outra', r.conexaoCifrada, SEGREDO)).toThrow();
    expect(await situacaoDoBanco(fabrica, 'exemplo', r.conexaoCifrada, { segredo: SEGREDO })).toEqual({ situacao: 'em_dia' });
  });

  it('criar de novo reaproveita o projeto e não repete migração nem troca a senha', async () => {
    const fabrica = fabricaDeDemonstracao();
    const primeira = await criarBancoDaInstituicao(fabrica, { codigo: 'exemplo' }, async () => undefined, { segredo: SEGREDO });
    const segunda = await criarBancoDaInstituicao(
      fabrica,
      { codigo: 'exemplo', projetoId: primeira.projetoId, conexaoCifrada: primeira.conexaoCifrada },
      async () => {
        throw new Error('não devia criar outro projeto');
      },
      { segredo: SEGREDO },
    );
    expect(segunda.migracoesAplicadas).toEqual([]);
    expect(segunda.conexaoCifrada).toBe(primeira.conexaoCifrada);
    expect(fabrica.projetosCriados).toHaveLength(1);
  });

  it('falha no meio: o projeto já criado fica guardado e a nova tentativa completa', async () => {
    const fabrica = fabricaDeDemonstracao();
    const ruim: Migracao[] = [...migracoesDoNucleo(), { numero: 3, nome: 'quebra', sql: 'SELECT * FROM tabela_que_nao_existe' }];
    let guardado: string | undefined;
    await expect(criarBancoDaInstituicao(fabrica, { codigo: 'exemplo' }, async (id) => void (guardado = id), { segredo: SEGREDO, migracoes: ruim })).rejects.toThrow();
    expect(guardado).toBe('demo-elo-exemplo');
    const ok = await criarBancoDaInstituicao(fabrica, { codigo: 'exemplo', projetoId: guardado }, async () => undefined, { segredo: SEGREDO });
    expect(ok.migracoesAplicadas).toEqual([]);
    expect(await situacaoDoBanco(fabrica, 'exemplo', ok.conexaoCifrada, { segredo: SEGREDO })).toEqual({ situacao: 'em_dia' });
  });

  it('migração nova no código deixa o banco "pendente"; atualizar aplica só a que falta', async () => {
    const fabrica = fabricaDeDemonstracao();
    const criado = await criarBancoDaInstituicao(fabrica, { codigo: 'exemplo' }, async () => undefined, { segredo: SEGREDO });
    const nova: Migracao = { numero: migracoesDoNucleo().length + 1, nome: 'teste', sql: 'CREATE TABLE nucleo.extra (x integer)' };
    const todas = [...migracoesDoNucleo(), nova];
    expect(await situacaoDoBanco(fabrica, 'exemplo', criado.conexaoCifrada, { segredo: SEGREDO, migracoes: todas })).toEqual({ situacao: 'migracao_pendente', pendentes: [nova.numero] });
    expect(await atualizarBancoDaInstituicao(fabrica, 'exemplo', criado.conexaoCifrada, { segredo: SEGREDO, migracoes: todas })).toEqual([nova.numero]);
    expect(await atualizarBancoDaInstituicao(fabrica, 'exemplo', criado.conexaoCifrada, { segredo: SEGREDO, migracoes: todas })).toEqual([]);
  });

  it('sem conexão guardada a situação é "sem banco"; conexão ilegível é "erro" (sem vazar nada)', async () => {
    const fabrica = fabricaDeDemonstracao();
    expect(await situacaoDoBanco(fabrica, 'exemplo', undefined)).toEqual({ situacao: 'sem_banco' });
    expect(await situacaoDoBanco(fabrica, 'exemplo', 'lixo', { segredo: SEGREDO })).toEqual({ situacao: 'erro' });
  });

  it('o papel da aplicação criado no banco não consegue apagar nem alterar a auditoria', async () => {
    const fabrica = fabricaDeDemonstracao();
    const criado = await criarBancoDaInstituicao(fabrica, { codigo: 'exemplo' }, async () => undefined, { segredo: SEGREDO });
    const banco = fabrica.abrir(decifrarConexao('exemplo', criado.conexaoCifrada, SEGREDO));
    await banco.administrar((adm) => adm.consultar(`SELECT 1`));
    await expect(banco.consultar('DELETE FROM nucleo.unidades')).rejects.toThrow();
    await expect(banco.consultar(`UPDATE auditoria.eventos SET usuario = 'x'`)).rejects.toThrow();
  });
});

describe('API do Neon (sem rede, com resposta simulada)', () => {
  function simulado(respostas: Record<string, unknown>, chamadas: { metodo: string; url: string; corpo?: string; auth?: string }[] = []) {
    const buscar = (async (url: string, init?: RequestInit) => {
      const caminho = String(url).replace('https://console.neon.tech/api/v2', '');
      chamadas.push({ metodo: init?.method ?? 'GET', url: caminho, corpo: init?.body as string | undefined, auth: (init?.headers as Record<string, string>).Authorization });
      const chave = Object.keys(respostas).find((k) => caminho.startsWith(k));
      return new Response(JSON.stringify(chave ? respostas[chave] : {}), { status: chave ? 200 : 404 });
    }) as unknown as typeof fetch;
    return buscar;
  }

  it('cria o projeto na região escolhida e devolve o endereço do dono', async () => {
    const chamadas: { metodo: string; url: string; corpo?: string; auth?: string }[] = [];
    const neon = projetosNeon(
      'chave-secreta',
      'aws-sa-east-1',
      simulado(
        {
          '/projects?search': { projects: [] },
          '/projects/p1/branches/b1/databases': { databases: [{ name: 'neondb', owner_name: 'neondb_owner' }] },
          '/projects/p1/connection_uri': { uri: 'postgresql://neondb_owner:x@host/neondb' },
          '/projects/p1': { project: { default_branch_id: 'b1' } },
          '/projects': { project: { id: 'p1' } },
        },
        chamadas,
      ),
    );
    expect(await neon.criarProjeto('elo-exemplo')).toEqual({ projetoId: 'p1' });
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'POST')!.corpo!)).toEqual({ project: { name: 'elo-exemplo', region_id: 'aws-sa-east-1' } });
    expect(await neon.conexaoDoDono('p1')).toBe('postgresql://neondb_owner:x@host/neondb');
    expect(chamadas.every((c) => c.auth === 'Bearer chave-secreta')).toBe(true);
  });

  it('sem default_branch_id na ficha do projeto, acha o ramo principal na lista de ramos', async () => {
    const chamadas: { metodo: string; url: string }[] = [];
    const neon = projetosNeon(
      'k',
      'aws-sa-east-1',
      simulado(
        {
          '/projects/p1/branches/b2/databases': { databases: [{ name: 'neondb', owner_name: 'neondb_owner' }] },
          '/projects/p1/branches': { branches: [{ id: 'b1', name: 'outro', default: false }, { id: 'b2', name: 'main', default: true }] },
          '/projects/p1/connection_uri': { uri: 'postgresql://neondb_owner:x@host/neondb' },
          '/projects/p1': { project: { id: 'p1' } },
        },
        chamadas,
      ),
    );
    expect(await neon.conexaoDoDono('p1')).toBe('postgresql://neondb_owner:x@host/neondb');
    expect(chamadas.some((c) => c.url === '/projects/p1/branches/b2/databases')).toBe(true);
  });

  it('aceita o ramo marcado como "primary" (nome antigo) e o ramo único', async () => {
    for (const branches of [[{ id: 'b2', primary: true }, { id: 'b3' }], [{ id: 'b2' }]]) {
      const neon = projetosNeon(
        'k',
        'aws-sa-east-1',
        simulado({
          '/projects/p1/branches/b2/databases': { databases: [{ name: 'neondb', owner_name: 'neondb_owner' }] },
          '/projects/p1/branches': { branches },
          '/projects/p1/connection_uri': { uri: 'postgresql://neondb_owner:x@host/neondb' },
          '/projects/p1': { project: { id: 'p1' } },
        }),
      );
      expect(await neon.conexaoDoDono('p1')).toBe('postgresql://neondb_owner:x@host/neondb');
    }
  });

  it('sem ramo principal identificável, pede para tentar de novo', async () => {
    const neon = projetosNeon(
      'k',
      'aws-sa-east-1',
      simulado({ '/projects/p1/branches': { branches: [{ id: 'b1' }, { id: 'b2' }] }, '/projects/p1': { project: { id: 'p1' } } }),
    );
    await expect(neon.conexaoDoDono('p1')).rejects.toThrow(/ainda não terminou de criar o projeto/);
  });

  it('reaproveita o projeto de mesmo nome e não cria outro', async () => {
    const chamadas: { metodo: string; url: string }[] = [];
    const neon = projetosNeon('k', 'aws-sa-east-1', simulado({ '/projects?search': { projects: [{ id: 'p9', name: 'elo-exemplo' }] } }, chamadas));
    expect(await neon.criarProjeto('elo-exemplo')).toEqual({ projetoId: 'p9' });
    expect(chamadas.some((c) => c.metodo === 'POST')).toBe(false);
  });

  it('recusa do Neon vira mensagem em português, sem chave nem endereço', async () => {
    const neon = projetosNeon('chave-secreta', 'aws-sa-east-1', (async () => new Response('{"message":"quota chave-secreta"}', { status: 403 })) as unknown as typeof fetch);
    await expect(neon.criarProjeto('elo-exemplo')).rejects.toThrow(/Neon recusou o pedido \(403\)/);
    await expect(neon.criarProjeto('elo-exemplo')).rejects.not.toThrow(/chave-secreta/);
  });

  it('recusa por falta de organização mostra o motivo do Neon e a dica da chave da organização', async () => {
    const corpo = '{"code":"","message":"org_id is required, you can find it on your organization settings page"}';
    const neon = projetosNeon('napi_chave1234', 'aws-sa-east-1', (async () => new Response(corpo, { status: 400 })) as unknown as typeof fetch);
    const erro = await neon.criarProjeto('elo-exemplo').then(() => new Error('devia ter falhado'), (e: Error) => e);
    expect(erro.message).toMatch(/Neon recusou o pedido \(400\)/);
    expect(erro.message).toMatch(/Motivo informado pelo Neon: "org_id is required/);
    expect(erro.message).toMatch(/chave de API da organização/);
  });

  it('motivo do Neon nunca carrega chave, endereço de conexão nem token', async () => {
    const corpo = JSON.stringify({ message: 'falhou com napi_abc123 em postgresql://dono:senha@host/bd usando chave-secreta e AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' });
    const neon = projetosNeon('chave-secreta', 'aws-sa-east-1', (async () => new Response(corpo, { status: 400 })) as unknown as typeof fetch);
    const erro = await neon.criarProjeto('elo-exemplo').then(() => new Error('devia ter falhado'), (e: Error) => e);
    expect(erro.message).toMatch(/Motivo informado pelo Neon/);
    for (const proibido of ['chave-secreta', 'napi_abc123', 'postgresql://', 'senha', 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA']) expect(erro.message).not.toContain(proibido);
  });

  it('resposta do Neon sem JSON não quebra a mensagem', async () => {
    const neon = projetosNeon('k', 'aws-sa-east-1', (async () => new Response('<html>erro</html>', { status: 502 })) as unknown as typeof fetch);
    const erro = await neon.criarProjeto('elo-exemplo').then(() => new Error('devia ter falhado'), (e: Error) => e);
    expect(erro.message).toBe('O Neon recusou o pedido (502). Confira a chave da API e o plano; nada foi alterado no Elo.');
  });
});
