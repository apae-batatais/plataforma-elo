import { describe, expect, it } from 'vitest';
import { calcularAderencia, faixaDaDiferenca } from '../dominio/aderencia';

describe('aderência: as três faixas', () => {
  it('até 1 ponto de diferença é alta (nos dois sentidos)', () => {
    expect(faixaDaDiferenca(0)).toBe('alta');
    expect(faixaDaDiferenca(1)).toBe('alta');
    expect(faixaDaDiferenca(-1)).toBe('alta');
  });
  it('acima de 1 e até 2 pontos é média', () => {
    expect(faixaDaDiferenca(1.01)).toBe('media');
    expect(faixaDaDiferenca(2)).toBe('media');
    expect(faixaDaDiferenca(-2)).toBe('media');
  });
  it('acima de 2 pontos é baixa', () => {
    expect(faixaDaDiferenca(2.01)).toBe('baixa');
    expect(faixaDaDiferenca(-4)).toBe('baixa');
  });

  it('usa a média das respostas da característica contra o nível esperado do cargo', () => {
    const esperados = [
      { caracteristicaId: 'a', nivel: 5 },
      { caracteristicaId: 'b', nivel: 5 },
      { caracteristicaId: 'c', nivel: 5 },
    ];
    const respostas = [
      { caracteristicaId: 'a', valor: 5 },
      { caracteristicaId: 'a', valor: 4 }, // média 4,5 → diferença 0,5
      { caracteristicaId: 'b', valor: 3 },
      { caracteristicaId: 'b', valor: 4 }, // média 3,5 → diferença 1,5
      { caracteristicaId: 'c', valor: 2 },
      { caracteristicaId: 'c', valor: 1 }, // média 1,5 → diferença 3,5
    ];
    expect(calcularAderencia(esperados, respostas)).toEqual([
      { caracteristicaId: 'a', faixa: 'alta' },
      { caracteristicaId: 'b', faixa: 'media' },
      { caracteristicaId: 'c', faixa: 'baixa' },
    ]);
  });

  it('característica sem resposta fica sem faixa, e resposta de característica fora do cargo é ignorada', () => {
    const r = calcularAderencia([{ caracteristicaId: 'a', nivel: 3 }], [{ caracteristicaId: 'z', valor: 5 }]);
    expect(r).toEqual([{ caracteristicaId: 'a', faixa: null }]);
  });

  it('resultado nunca traz número: só a característica e a faixa', () => {
    const r = calcularAderencia([{ caracteristicaId: 'a', nivel: 3 }], [{ caracteristicaId: 'a', valor: 4 }]);
    expect(Object.keys(r[0]).sort()).toEqual(['caracteristicaId', 'faixa']);
    expect(typeof r[0].faixa).toBe('string');
  });
});
