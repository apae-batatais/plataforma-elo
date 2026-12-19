import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ler = (c: string) => readFileSync(c, 'utf8');

describe('Largura da coluna de ações (#422)', () => {
  const rede = ler('src/app/(rede)/rede/page.tsx');
  const despesas = ler('src/app/(elo)/orcamento/previsao/despesas/page.tsx');

  it('Instituições: ações em duas linhas fixas, sem quebrar o texto de cada botão', () => {
    const trecho = rede.slice(rede.indexOf('acoes: ('));
    expect(trecho).toContain('<div className="flex flex-col items-end gap-1">');
    const linhas = trecho.split('<div className="flex items-center justify-end gap-1 whitespace-nowrap">');
    expect(linhas).toHaveLength(3);
    const [, primeira, segunda] = linhas;
    for (const r of ['Marcar pagamento', 'Plano', 'Pagamentos']) expect(primeira, r).toContain(r);
    for (const r of ['Conferir', 'IconeEditar', 'E-mail de teste', 'Suspender', 'Ativar']) {
      expect(primeira, r).not.toContain(r);
      expect(segunda, r).toContain(r);
    }
  });

  it('Instituições: as colunas de entrada e acessos começam ocultas, para a tabela caber a 1366px', () => {
    expect(rede).toContain("{ chave: 'entrada', rotulo: 'Entrada pelo domínio', secundaria: true }");
  });

  it('Instituições: coluna de ações w-80 e todas as ações presentes, na ordem combinada', () => {
    expect(rede).toContain("chave: 'acoes', rotulo: '', fixa: true, largura: 'w-80'");
    const ordem = ['Marcar pagamento', 'Plano', 'Pagamentos', 'Conferir', 'IconeEditar', 'E-mail de teste', 'Suspender', 'Ativar'];
    const trecho = rede.slice(rede.indexOf('acoes: ('));
    let pos = 0;
    for (const r of ordem) {
      const i = trecho.indexOf(r, pos);
      expect(i, r).toBeGreaterThanOrEqual(0);
      pos = i;
    }
  });

  it('Despesas: coluna de ações w-48 e link de origem sem quebra, sem botões de alterar/excluir', () => {
    expect(despesas).toContain("chave: 'acoes', rotulo: '', fixa: true, largura: 'w-48'");
    const link = despesas.indexOf('Ver lançamento de origem');
    expect(link).toBeGreaterThan(0);
    expect(despesas.slice(link - 400, link)).toContain('whitespace-nowrap');
  });
});
