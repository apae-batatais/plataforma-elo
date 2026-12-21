import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErroPermissao } from '@/nucleo/acesso/autorizador';
import { ErroValidacao } from '@/nucleo/acesso/gestao';
import { ErroConflito } from '@/nucleo/dados/tabela';

// Regra da proposta #381: a recusa de uma regra volta ao formulário (sem redirecionar);
// o sucesso redireciona com ?ok=; falha inesperada continua subindo.
let efeito: () => Promise<void> = async () => {};
vi.mock('next/navigation', () => ({
  redirect: (destino: string) => {
    throw new Error(`REDIRECT:${destino}`);
  },
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('@/plataforma/sessao', () => ({ usuarioLogado: async () => ({ autorizador: {} }) }));
vi.mock('@/plataforma/registro-acessos', () => ({ comRegistroDeAcessos: async (_i: string, _a: string, _m: unknown, acao: () => Promise<unknown>) => acao() }));
vi.mock('@/plataforma/aplicacao', () => ({ obterAplicacao: async () => ({ planilhas: {}, config: { modo: 'demonstracao' } }) }));
vi.mock('@/nucleo/acesso/gestao', async (original) => ({ ...(await original<typeof import('@/nucleo/acesso/gestao')>()), excluirArea: () => efeito() }));

const dados = () => {
  const f = new FormData();
  f.set('id', 'a1');
  f.set('versao', '1');
  return f;
};

describe('erros das ações de Administração', () => {
  beforeEach(() => {
    efeito = async () => {};
  });

  it.each([
    ['validação', new ErroValidacao('Não dá para excluir: há serviços.')],
    ['permissão', new ErroPermissao('Sem permissão.')],
    ['conflito', new ErroConflito('Mudou enquanto você editava.')],
  ])('devolve o erro de %s ao formulário, sem redirecionar', async (_, erro) => {
    efeito = async () => {
      throw erro;
    };
    const { acaoExcluirArea } = await import('@/app/(elo)/admin/acoes');
    expect(await acaoExcluirArea(dados())).toEqual({ erro: erro.message });
  });

  it('redireciona com a confirmação quando dá certo', async () => {
    const { acaoExcluirArea } = await import('@/app/(elo)/admin/acoes');
    await expect(acaoExcluirArea(dados())).rejects.toThrow(/REDIRECT:\/admin\/areas\?ok=/);
  });

  it('falha inesperada continua subindo, sem virar mensagem', async () => {
    efeito = async () => {
      throw new Error('banco caiu');
    };
    const { acaoExcluirArea } = await import('@/app/(elo)/admin/acoes');
    await expect(acaoExcluirArea(dados())).rejects.toThrow('banco caiu');
  });
});
