import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErroPermissao } from '@/nucleo/acesso/autorizador';
import { ErroConflito } from '@/nucleo/dados/tabela';
import { ErroTermo } from '@/modulos/parcerias/aplicacao/parcerias';

// Proposta #407 (conferência de 19/12/2026): no Novo termo e em Adicionar fonte, a recusa de uma regra
// volta ao formulário (sem redirecionar), para não apagar o cronograma e o plano digitados.
let efeito: () => Promise<string | void> = async () => 't1';
vi.mock('next/navigation', () => ({
  redirect: (destino: string) => {
    throw new Error(`REDIRECT:${destino}`);
  },
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('@/plataforma/sessao', () => ({ usuarioLogado: async () => ({ email: 'pessoa@exemplo.org', autorizador: {} }) }));
vi.mock('@/plataforma/aplicacao', () => ({ obterAplicacao: async () => ({ planilhas: {} }) }));
vi.mock('@/modulos/parcerias/aplicacao/parcerias', async (original) => ({
  ...(await original<typeof import('@/modulos/parcerias/aplicacao/parcerias')>()),
  criarTermo: () => efeito(),
  adicionarFonte: () => efeito(),
}));

const dados = () => {
  const f = new FormData();
  f.set('termo_id', 't1');
  f.append('parcela_mes', '2027-01');
  f.append('parcela_valor', '100');
  return f;
};

describe('erros das ações de cadastro de fonte em Parcerias', () => {
  beforeEach(() => {
    efeito = async () => 't1';
  });

  it.each([
    ['regra do termo', new ErroTermo('Mês 2027-01 repetido no cronograma.')],
    ['permissão', new ErroPermissao('Sem permissão.')],
    ['conflito', new ErroConflito('Mudou enquanto você editava.')],
  ])('devolve o erro de %s ao formulário, sem redirecionar', async (_, erro) => {
    efeito = async () => {
      throw erro;
    };
    const { acaoCriarTermo, acaoAdicionarFonte } = await import('@/app/(elo)/parcerias/acoes');
    expect(await acaoCriarTermo(dados())).toEqual({ erro: erro.message });
    expect(await acaoAdicionarFonte(dados())).toEqual({ erro: erro.message });
  });

  it('erro de preenchimento do cronograma também volta ao formulário', async () => {
    const f = dados();
    f.append('parcela_mes', '');
    f.append('parcela_valor', '50');
    const { acaoAdicionarFonte } = await import('@/app/(elo)/parcerias/acoes');
    expect(await acaoAdicionarFonte(f)).toEqual({ erro: 'Cronograma, linha 2: informe o mês.' });
  });

  it('redireciona com a confirmação quando dá certo', async () => {
    const { acaoCriarTermo, acaoAdicionarFonte } = await import('@/app/(elo)/parcerias/acoes');
    await expect(acaoCriarTermo(dados())).rejects.toThrow(/REDIRECT:\/parcerias\/t1\?ok=/);
    await expect(acaoAdicionarFonte(dados())).rejects.toThrow(/REDIRECT:\/parcerias\/t1\?ok=/);
  });

  it('falha inesperada continua subindo, sem virar mensagem', async () => {
    efeito = async () => {
      throw new Error('banco caiu');
    };
    const { acaoCriarTermo } = await import('@/app/(elo)/parcerias/acoes');
    await expect(acaoCriarTermo(dados())).rejects.toThrow('banco caiu');
  });
});
