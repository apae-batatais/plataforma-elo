import { beforeEach, describe, expect, it, vi } from 'vitest';

// Pote de cookies falso: o que o servidor grava é o que ele lê de volta.
const pote = new Map<string, string>();
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (n: string) => (pote.has(n) ? { name: n, value: pote.get(n)! } : undefined),
    set: (n: string, v: string) => void pote.set(n, v),
    delete: (n: string) => void pote.delete(n),
  }),
  headers: async () => new Headers(),
}));
vi.mock('@/plataforma/instituicao', () => ({ configGeral: () => ({ modo: 'demonstracao', segredoSessao: 'segredo-de-teste-com-mais-de-32-caracteres' }) }));
vi.mock('@/plataforma/rede', () => ({ aplicacaoDaRede: async () => null, instituicoesDoElo: async () => [] }));
vi.mock('@/plataforma/aplicacao', () => ({ aplicacaoDa: async () => null }));

const { COOKIE_DOMINIO_GOOGLE, COOKIE_ESCOLHA, dominioConfirmado, guardarDominioConfirmado, guardarEscolhaPendente, limparDominioConfirmado } =
  await import('@/plataforma/entrada');

describe('domínio confirmado pelo Google para a troca de instituição (ADR-052, regra 5)', () => {
  beforeEach(() => pote.clear());

  it('guarda o hd do login e devolve só para o mesmo e-mail', async () => {
    await guardarDominioConfirmado('pessoa@exemplo.local', 'exemplo.local');
    expect(await dominioConfirmado('pessoa@exemplo.local')).toBe('exemplo.local');
    expect(await dominioConfirmado('outra@exemplo.local')).toBeUndefined();
  });

  it('conta pessoal (sem hd) não ganha domínio, mesmo com e-mail terminado no domínio da instituição', async () => {
    await guardarDominioConfirmado('pessoa@exemplo.local');
    expect(await dominioConfirmado('pessoa@exemplo.local')).toBeUndefined();
  });

  it('sem o cookie, cookie forjado ou cookie de outro tipo, não há domínio', async () => {
    expect(await dominioConfirmado('pessoa@exemplo.local')).toBeUndefined();
    pote.set(COOKIE_DOMINIO_GOOGLE, 'valor-inventado');
    expect(await dominioConfirmado('pessoa@exemplo.local')).toBeUndefined();
    // A escolha pendente também é assinada, mas não vale como domínio confirmado.
    await guardarEscolhaPendente('pessoa@exemplo.local', 'Pessoa', 'exemplo.local');
    pote.set(COOKIE_DOMINIO_GOOGLE, pote.get(COOKIE_ESCOLHA)!);
    expect(await dominioConfirmado('pessoa@exemplo.local')).toBeUndefined();
  });

  it('sair apaga o domínio guardado', async () => {
    await guardarDominioConfirmado('pessoa@exemplo.local', 'exemplo.local');
    await limparDominioConfirmado();
    expect(await dominioConfirmado('pessoa@exemplo.local')).toBeUndefined();
  });
});
