import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { middleware } from '@/middleware';
import { CABECALHO_INSTITUICAO } from '@/plataforma/caminho-talentos';
import { vitrineDisponivel } from '@/plataforma/vitrine-talentos';

/** Cabeçalhos que o middleware repassa às páginas (o Next os devolve com o prefixo x-middleware-request-). */
const repassado = (r: Response, nome: string) => r.headers.get(`x-middleware-request-${nome}`);

const pedido = (caminho: string, cabecalhos: Record<string, string> = {}) =>
  new NextRequest(new URL(caminho, 'https://elo.exemplo.local'), { headers: cabecalhos });

describe('middleware do caminho público do Talentos (ADR-052): ninguém escolhe a instituição pelo cabeçalho', () => {
  it('descarta o cabeçalho interno vindo do navegador em qualquer outra página', () => {
    for (const caminho of ['/', '/admin', '/pessoas', '/talentos-vagas', '/rede', '/api/rotina']) {
      const r = middleware(pedido(caminho, { [CABECALHO_INSTITUICAO]: 'outra' }));
      expect(r.status, caminho).toBe(200);
      expect(repassado(r, CABECALHO_INSTITUICAO), caminho).toBeNull();
    }
  });

  it('em /i/<código>/talentos-vagas, vale o código do caminho, nunca o do navegador', () => {
    const r = middleware(pedido('/i/exemplo/talentos-vagas/vagas', { [CABECALHO_INSTITUICAO]: 'outra' }));
    expect(repassado(r, CABECALHO_INSTITUICAO)).toBe('exemplo');
    expect(r.headers.get('x-middleware-rewrite')).toContain('/talentos-vagas/vagas');
  });

  it('/i/<código>/talentos (endereço antigo) responde 404', () => {
    expect(middleware(pedido('/i/exemplo/talentos')).status).toBe(404);
    expect(middleware(pedido('/i/exemplo/talentos/entrar')).status).toBe(404);
  });

  it('/i/<código> fora do Talentos não abre nada', () => {
    expect(middleware(pedido('/i/exemplo/admin')).status).toBe(404);
    expect(middleware(pedido('/i/exemplo')).status).toBe(404);
  });
});

describe('link "Abrir a vitrine de vagas" na Rede', () => {
  it('só para instituição ativa cujo plano inclui o Talentos (isenta: todos os apps)', () => {
    expect(vitrineDisponivel('ativa', null)).toBe(true);
    expect(vitrineDisponivel('ativa', { plano: 'avancado', complementos: [] })).toBe(true);
    expect(vitrineDisponivel('ativa', { plano: 'basico', complementos: [] })).toBe(false);
    expect(vitrineDisponivel('preparacao', null)).toBe(false);
    expect(vitrineDisponivel('suspensa', null)).toBe(false);
  });
});
