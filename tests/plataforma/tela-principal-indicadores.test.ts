import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/plataforma/estrutura', () => ({ situacaoDaEstrutura: async () => null }));

import { Autorizador } from '@/nucleo/acesso/autorizador';
import { armazenamentoDeTeste } from '../apoio/dados-teste';
import { idsPrevisiveis } from '@/nucleo/armazenamento/ids-previsiveis';
import { lerTabelas, type Dados } from '@/nucleo/dados/tabela';
import { popularDadosFicticios } from '@/nucleo/estrutura/dados-ficticios';
import { prepararEstrutura } from '@/nucleo/estrutura/preparar';
import { Atribuicoes, PerfilPermissoes, Servicos, Usuarios } from '@/nucleo/estrutura/tabelas';
import { lerIndicadoresGerenciais } from '@/plataforma/indicadores-gerenciais';
import { lerPendenciasDaPessoa } from '@/plataforma/pendencias-da-pessoa';
import { ESTRUTURA_DOS_MODULOS, popularDemonstracaoDosModulos } from '@/plataforma/registro-modulos';
import { nomeDoMes, tituloDaExecucao, tituloDoTempo } from '@/plataforma/textos-do-inicio';

const AGORA = new Date('2026-11-14T15:00:00Z');
let p: Dados;

async function como(email: string): Promise<Autorizador> {
  const [usuarios, atribuicoes, perfilPermissoes, servicos] = await lerTabelas(p, [Usuarios, Atribuicoes, PerfilPermissoes, Servicos] as const);
  return new Autorizador(email, { usuarios: usuarios.ativos(), atribuicoes: atribuicoes.ativos(), perfilPermissoes: perfilPermissoes.ativos(), servicos: servicos.todos() });
}

beforeAll(async () => {
  p = { armazenamento: await armazenamentoDeTeste(), novoId: idsPrevisiveis('teste') };
  await prepararEstrutura(p, ESTRUTURA_DOS_MODULOS, 'sistema', []);
  await popularDadosFicticios(p);
  await popularDemonstracaoDosModulos(p);
});

describe('Indicadores da tela principal: quem vê (regras 8 e 10)', () => {
  it('Diretoria vê o tempo e a execução completa (despesa e receita)', async () => {
    const r = await lerIndicadoresGerenciais(p, await como('diretoria@exemplo.local'), { agora: AGORA });
    expect(r.tempo?.estado).toBe('ok');
    expect(r.execucao?.estado).toBe('ok');
    if (r.execucao?.estado === 'ok') {
      expect(r.execucao.dado.nivel).toBe('completo');
      expect(r.execucao.dado.medidas.map((m) => m.id)).toEqual(['despesa', 'receita']);
    }
  });

  it('quem não tem as permissões não recebe os cartões (nem chama os casos de uso)', async () => {
    const r = await lerIndicadoresGerenciais(p, await como('funcionario@exemplo.local'), { agora: AGORA });
    expect(r).toEqual({ tempo: null, execucao: null });
  });

  it('app fora do plano não gera cartão', async () => {
    const r = await lerIndicadoresGerenciais(p, await como('diretoria@exemplo.local'), { agora: AGORA, desligados: new Set(['orcamento', 'requisicoes']) });
    expect(r).toEqual({ tempo: null, execucao: null });
  });

  it('Coordenação com escopo vê só a despesa dos seus serviços, sem receita', async () => {
    const r = await lerIndicadoresGerenciais(p, await como('coord.ur@exemplo.local'), { agora: AGORA });
    if (r.execucao?.estado === 'ok') {
      expect(r.execucao.dado.nivel).toBe('escopo');
      expect(r.execucao.dado.medidas).toEqual([{ id: 'despesa', nome: 'Despesa dos seus serviços', execucao: expect.anything() }].map((m) => ({ ...m, execucao: expect.toSatisfy((v: unknown) => v === null || typeof v === 'number') })));
    } else {
      expect(r.execucao).toBeNull();
    }
  });
});

describe('Pendências da tela principal', () => {
  it('pessoa sem perfil recebe o aviso e nada é lido', async () => {
    const r = await lerPendenciasDaPessoa(p, await como('ninguem@exemplo.local'), { semPerfil: true, fora: new Set() });
    expect(r.pendencias).toHaveLength(1);
    expect(r.pendencias[0].texto).toContain('perfil de acesso');
    expect(r.falhas).toEqual([]);
  });

  it('pendência de app fora do plano não aparece', async () => {
    const a = await como('diretoria@exemplo.local');
    const todas = await lerPendenciasDaPessoa(p, a, { semPerfil: false, fora: new Set() });
    const apps = new Set(todas.pendencias.map((x) => x.app).filter(Boolean) as string[]);
    const sem = await lerPendenciasDaPessoa(p, a, { semPerfil: false, fora: apps });
    expect(sem.pendencias.every((x) => !x.app)).toBe(true);
  });
});

describe('Textos dos cartões', () => {
  it('mês pelo nome', () => expect(nomeDoMes('2026-03')).toBe('março'));
  it('tempo: conclusão dentro, acima e sem dados', () => {
    const base = { total: 3, mediaHoras: 18, referenciaHoras: 24, pct: 86, dentroDoCombinado: true };
    expect(tituloDoTempo(base)).toBe('Requisições levam 18 h úteis para serem atendidas, dentro do prazo combinado');
    expect(tituloDoTempo({ ...base, dentroDoCombinado: false })).toContain('acima do prazo combinado');
    expect(tituloDoTempo({ ...base, total: 0, mediaHoras: null })).toBe('Nenhuma requisição concluída nos últimos 3 meses');
  });
  it('execução: percentual real (acima de 100% escrito) e sem Previsão', () => {
    const e = { ano: 2026, ate: '2026-03', nivel: 'completo' as const, previsaoAprovada: true, medidas: [{ id: 'despesa' as const, nome: 'Despesa', execucao: 112 }] };
    expect(tituloDaExecucao(e)).toBe('Despesa executou 112% do previsto até março');
    expect(tituloDaExecucao({ ...e, previsaoAprovada: false })).toContain('sem Previsão aprovada');
    expect(tituloDaExecucao({ ...e, nivel: 'escopo' })).toContain('Despesa dos seus serviços');
  });
});
