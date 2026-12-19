import { describe, expect, it } from 'vitest';
import { caminhoDoTalentos, prefixoDaInstituicao, reescreverCaminhoTalentos } from '@/plataforma/caminho-talentos';

describe('caminho público do Talentos por instituição (ADR-052)', () => {
  it('reescreve /i/<código>/talentos/... para as páginas de /talentos', () => {
    expect(reescreverCaminhoTalentos('/i/exemplo/talentos')).toEqual({ codigo: 'exemplo', destino: '/talentos' });
    expect(reescreverCaminhoTalentos('/i/exemplo/talentos/vagas')).toEqual({ codigo: 'exemplo', destino: '/talentos/vagas' });
    expect(reescreverCaminhoTalentos('/i/Exemplo/talentos/imagem/abc')).toEqual({ codigo: 'exemplo', destino: '/talentos/imagem/abc' });
  });

  it('não reescreve outros caminhos nem código fora do padrão', () => {
    expect(reescreverCaminhoTalentos('/talentos')).toBeNull();
    expect(reescreverCaminhoTalentos('/i/exemplo/admin')).toBeNull();
    expect(reescreverCaminhoTalentos('/i/exemplo/talentosx')).toBeNull();
    expect(reescreverCaminhoTalentos('/i/..%2Fx/talentos')).toBeNull();
    expect(reescreverCaminhoTalentos('/i/%E0%A4%A/talentos')).toBeNull();
    expect(reescreverCaminhoTalentos('/i//talentos')).toBeNull();
  });

  it('monta o caminho com ou sem o código da instituição', () => {
    expect(caminhoDoTalentos('exemplo', '/talentos/entrar?ok=1')).toBe('/i/exemplo/talentos/entrar?ok=1');
    expect(caminhoDoTalentos(null, '/talentos/entrar')).toBe('/talentos/entrar');
    expect(prefixoDaInstituicao('a b')).toBe('/i/a%20b');
  });
});
