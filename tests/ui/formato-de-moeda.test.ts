import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatarValor, partesMoeda } from '@/ui/formato';

const nbsp = (t: string) => t.replace(/ /g, ' ');

describe('formatarValor (moeda)', () => {
  it('sempre milhar e 2 casas', () => {
    expect(nbsp(formatarValor(1234.5, 'moeda'))).toBe('R$ 1.234,50');
    expect(nbsp(formatarValor(0, 'moeda'))).toBe('R$ 0,00');
    expect(nbsp(formatarValor(1000000, 'moeda'))).toBe('R$ 1.000.000,00');
    expect(nbsp(formatarValor(-150.9, 'moeda'))).toBe('-R$ 150,90');
  });
});

describe('partesMoeda (formato contábil)', () => {
  it('separa o símbolo do número', () => {
    expect(partesMoeda(1234.56)).toEqual({ simbolo: 'R$', numero: '1.234,56' });
    expect(partesMoeda(-1234.56).numero).toBe('-1.234,56');
    expect(partesMoeda(0).numero).toBe('0,00');
  });
});

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const c = join(dir, n);
    return statSync(c).isDirectory() ? arquivos(c) : /\.(ts|tsx)$/.test(n) ? [c] : [];
  });
}

describe('fonte única da moeda', () => {
  it("nenhum arquivo fora de src/ui/formato.ts usa style: 'currency' ou currency: 'BRL'", () => {
    const achados: string[] = [];
    for (const f of arquivos('src')) {
      if (f.replace(/\\/g, '/') === 'src/ui/formato.ts') continue;
      readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
        if (/style:\s*'currency'|currency:\s*'BRL'/.test(l)) achados.push(`${f}:${i + 1}`);
      });
    }
    expect(achados, 'use formatarValor de src/ui/formato.ts').toEqual([]);
  });
});
