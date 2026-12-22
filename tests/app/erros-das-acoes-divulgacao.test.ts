import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErroPermissao } from '@/nucleo/acesso/autorizador';
import { ErroConflito } from '@/nucleo/dados/tabela';
import { ErroTalentos } from '@/modulos/talentos/dominio/regras';

// Proposta #380 (conferência de 19/12/2026): em Divulgação do Talentos, a recusa ao salvar o texto ou ao
// retirar uma imagem volta ao formulário (sem redirecionar), para não apagar o que foi digitado.
let efeito: () => Promise<unknown> = async () => {};
vi.mock('next/navigation', () => ({
  redirect: (destino: string) => {
    throw new Error(`REDIRECT:${destino}`);
  },
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('@/plataforma/sessao', () => ({ usuarioLogado: async () => ({ email: 'pessoa@exemplo.org', autorizador: {} }) }));
vi.mock('@/plataforma/aplicacao', () => ({ obterAplicacao: async () => ({ planilhas: {} }) }));
vi.mock('@/plataforma/talentos', () => ({ talentosDisponivel: () => true }));
vi.mock('@/modulos/talentos/aplicacao/divulgacao', async (original) => ({
  ...(await original<typeof import('@/modulos/talentos/aplicacao/divulgacao')>()),
  salvarDivulgacao: () => efeito(),
  retirarImagem: () => efeito(),
}));

const texto = () => {
  const f = new FormData();
  f.set('versao', '1');
  f.set('missao', 'Texto longo que a pessoa digitou.');
  return f;
};
const imagem = () => {
  const f = new FormData();
  f.set('id', 'img1');
  f.set('versao', '1');
  return f;
};

describe('erros da tela Divulgação do Talentos', () => {
  beforeEach(() => {
    efeito = async () => {};
  });

  it('conflito de versão ao salvar o texto volta ao formulário, com a mensagem de reabrir', async () => {
    efeito = async () => {
      throw new ErroConflito('versão antiga');
    };
    const { acaoSalvarDivulgacao } = await import('@/app/(elo)/talentos/divulgacao/acoes');
    expect(await acaoSalvarDivulgacao(texto())).toEqual({ erro: 'A divulgação mudou enquanto você editava. Reabra a página e tente de novo.' });
  });

  it.each([
    ['regra', new ErroTalentos('A missão passa de 1.500 caracteres.')],
    ['permissão', new ErroPermissao('Sem permissão.')],
  ])('erro de %s ao salvar ou retirar volta ao formulário, sem redirecionar', async (_, erro) => {
    efeito = async () => {
      throw erro;
    };
    const { acaoSalvarDivulgacao, acaoRetirarImagem } = await import('@/app/(elo)/talentos/divulgacao/acoes');
    expect(await acaoSalvarDivulgacao(texto())).toEqual({ erro: erro.message });
    expect(await acaoRetirarImagem(imagem())).toEqual({ erro: erro.message });
  });

  it('redireciona com a confirmação quando dá certo', async () => {
    const { acaoSalvarDivulgacao } = await import('@/app/(elo)/talentos/divulgacao/acoes');
    await expect(acaoSalvarDivulgacao(texto())).rejects.toThrow(/REDIRECT:\/talentos\/divulgacao\?ok=/);
  });

  it('falha inesperada continua subindo, sem virar mensagem', async () => {
    efeito = async () => {
      throw new Error('banco caiu');
    };
    const { acaoSalvarDivulgacao } = await import('@/app/(elo)/talentos/divulgacao/acoes');
    await expect(acaoSalvarDivulgacao(texto())).rejects.toThrow('banco caiu');
  });
});
