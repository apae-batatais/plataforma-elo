import { describe, expect, it } from 'vitest';
import { caminhoDoTalentos, prefixoDaInstituicao, reescreverCaminhoTalentos } from '@/plataforma/caminho-talentos';

describe('caminho público do Talentos por instituição (ADR-052)', () => {
  it('reescreve /i/<código>/talentos-vagas/... para as páginas públicas', () => {
    expect(reescreverCaminhoTalentos('/i/exemplo/talentos-vagas')).toEqual({ codigo: 'exemplo', destino: '/talentos-vagas' });
    expect(reescreverCaminhoTalentos('/i/exemplo/talentos-vagas/vagas')).toEqual({ codigo: 'exemplo', destino: '/talentos-vagas/vagas' });
    expect(reescreverCaminhoTalentos('/i/Exemplo/talentos-vagas/imagem/abc')).toEqual({ codigo: 'exemplo', destino: '/talentos-vagas/imagem/abc' });
  });

  it('o endereço antigo /i/<código>/talentos não reescreve mais (vira "Página não encontrada")', () => {
    expect(reescreverCaminhoTalentos('/i/exemplo/talentos')).toBeNull();
    expect(reescreverCaminhoTalentos('/i/exemplo/talentos/vagas')).toBeNull();
    expect(reescreverCaminhoTalentos('/i/exemplo/talentos/confirmar')).toBeNull();
  });

  it('não reescreve outros caminhos nem código fora do padrão', () => {
    expect(reescreverCaminhoTalentos('/talentos-vagas')).toBeNull();
    expect(reescreverCaminhoTalentos('/i/exemplo/admin')).toBeNull();
    expect(reescreverCaminhoTalentos('/i/exemplo/talentos-vagasx')).toBeNull();
    expect(reescreverCaminhoTalentos('/i/..%2Fx/talentos-vagas')).toBeNull();
    expect(reescreverCaminhoTalentos('/i/%E0%A4%A/talentos-vagas')).toBeNull();
    expect(reescreverCaminhoTalentos('/i//talentos-vagas')).toBeNull();
  });

  it('monta o caminho com ou sem o código da instituição', () => {
    expect(caminhoDoTalentos('exemplo', '/talentos-vagas/entrar?ok=1')).toBe('/i/exemplo/talentos-vagas/entrar?ok=1');
    expect(caminhoDoTalentos(null, '/talentos-vagas/entrar')).toBe('/talentos-vagas/entrar');
    expect(prefixoDaInstituicao('a b')).toBe('/i/a%20b');
  });
});
