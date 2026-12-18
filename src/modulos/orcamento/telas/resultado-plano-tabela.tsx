'use client';

/**
 * Tabela do Resultado por plano de contas (#396): linhas em árvore (Despesas › Grupo › Item), colunas por Área
 * e Serviço, célula = realizado com o previsto embaixo. Só apresentação: os números já chegam somados.
 * Os Grupos abertos ficam no endereço (`abertos`), para o link e a impressão saírem como a pessoa vê.
 */
import { useState } from 'react';
import type { CelulaPlano, ColunaPlano, LinhaPlano } from '../dominio/resultado-plano';
import { CelulaMoeda } from '@/ui/celula-moeda';
import { reais } from './formato';

function Celula({ c, total, resultado }: { c: CelulaPlano | null; total: boolean; resultado: boolean }) {
  if (!c) return <span aria-label="sem valor">—</span>;
  const falta = resultado && c.realizado < 0;
  return (
    <span title={`Realizado ${reais(c.realizado)}${c.previsto === null ? '' : ` de ${reais(c.previsto)} previstos`}`}>
      <span className="block font-semibold tabular-nums">
        <CelulaMoeda valor={c.realizado} />
        {resultado && <span className="ml-1 text-xs font-normal">{falta ? 'Falta' : c.realizado > 0 ? 'Sobra' : ''}</span>}
      </span>
      <span className="block text-xs text-texto-suave tabular-nums">{c.previsto === null ? 'sem previsto' : <span className="flex gap-1"><span>de</span><span className="flex-1"><CelulaMoeda valor={c.previsto} /></span></span>}</span>
      {total && c.execucao !== null && <span className="block text-xs tabular-nums">{c.execucao.toLocaleString('pt-BR')}% executado</span>}
    </span>
  );
}

export function TabelaResultadoPlano({ linhas, colunas, abertosIniciais }: { linhas: LinhaPlano[]; colunas: ColunaPlano[]; abertosIniciais: string[] }) {
  const [abertos, setAbertos] = useState<Set<string>>(new Set(abertosIniciais));
  const comFilhos = new Set(linhas.map((l) => l.pai).filter((x): x is string => !!x));
  const expansiveis = [...comFilhos].filter((id) => id !== 'bloco:despesas' && id !== 'bloco:receitas');

  const mudar = (novo: Set<string>) => {
    setAbertos(novo);
    const url = new URL(window.location.href);
    if (novo.size) url.searchParams.set('abertos', [...novo].join(',')); else url.searchParams.delete('abertos');
    window.history.replaceState(null, '', url);
  };
  const alternar = (id: string) => {
    const n = new Set(abertos);
    if (n.has(id)) n.delete(id); else n.add(id);
    mudar(n);
  };
  // Blocos Despesas e Receitas começam abertos; Grupos, fechados.
  const visivel = (l: LinhaPlano): boolean => {
    if (!l.pai) return true;
    const pai = linhas.find((x) => x.id === l.pai)!;
    if (pai.tipo === 'bloco') return !abertos.has(`fechado:${pai.id}`);
    return abertos.has(pai.id) && visivel(pai);
  };

  // Cabeçalho em dois níveis: Área acima, Serviço abaixo.
  const grupos: { area: string; span: number }[] = [];
  for (const c of colunas) {
    if (c.tipo === 'geral') grupos.push({ area: 'Todas as áreas', span: 1 });
    else if (grupos.at(-1)?.area === c.area) grupos[grupos.length - 1].span++;
    else grupos.push({ area: c.area, span: 1 });
  }
  const comAreas = colunas.some((c) => c.tipo !== 'geral');

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2 print:hidden">
        <button type="button" className="min-h-11 rounded-md border border-borda-forte px-3 text-sm font-semibold" onClick={() => mudar(new Set(expansiveis))}>
          Abrir todos
        </button>
        <button type="button" className="min-h-11 rounded-md border border-borda-forte px-3 text-sm font-semibold" onClick={() => mudar(new Set())}>
          Fechar todos
        </button>
      </div>
      <div className="max-h-[75vh] overflow-auto rounded-cartao border border-borda print:max-h-none print:overflow-visible">
        <table className="resultado-plano w-full border-collapse text-sm">
          <caption className="sr-only">Resultado por plano de contas: realizado e previsto por Área e Serviço</caption>
          <thead className="sticky top-0 z-10 bg-superficie-2">
            {comAreas && (
              <tr>
                <th scope="col" className="sticky left-0 z-20 bg-superficie-2 px-3 py-2 text-left" rowSpan={2}>Linha</th>
                {grupos.map((g) => (
                  <th key={g.area} scope="colgroup" colSpan={g.span} className="border-l border-borda px-3 py-2 text-center">{g.area}</th>
                ))}
              </tr>
            )}
            <tr>
              {!comAreas && <th scope="col" className="sticky left-0 z-20 bg-superficie-2 px-3 py-2 text-left">Linha</th>}
              {colunas.map((c) => (
                <th key={c.chave} scope="col" className={`whitespace-nowrap border-l border-borda px-3 py-2 text-right ${c.tipo === 'servico' ? 'font-normal' : ''}`}>
                  {c.tipo === 'area' ? 'Total' : c.rotulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.filter(visivel).map((l) => {
              const expande = l.tipo === 'grupo' && comFilhos.has(l.id);
              const aberto = abertos.has(l.id);
              const forte = l.tipo === 'bloco' || l.tipo === 'resultado';
              return (
                <tr key={l.id} className={`border-t border-borda ${forte ? 'bg-superficie-2 font-bold' : ''}`}>
                  <th scope="row" title={l.incluiFolha ? `Inclui folha prevista de ${reais(l.incluiFolha)}` : undefined} className={`sticky left-0 z-[1] min-w-56 px-3 py-2 text-left font-[inherit] ${forte ? 'bg-superficie-2' : 'bg-superficie'}`} style={{ paddingLeft: l.tipo === 'item' || l.tipo === 'fonte' ? '2.25rem' : l.tipo === 'grupo' ? '1.25rem' : undefined }}>
                    {expande ? (
                      <button type="button" aria-expanded={aberto} onClick={() => alternar(l.id)} aria-label={`${aberto ? 'Fechar' : 'Abrir'} ${l.rotulo}`} className="inline-flex min-h-11 items-center gap-2 text-left font-semibold print:min-h-0">
                        <span aria-hidden="true" className="inline-block w-3 print:hidden">{aberto ? '▾' : '▸'}</span>
                        {l.rotulo}
                      </button>
                    ) : (
                      l.rotulo
                    )}
                    {l.encerrado && <span className="ml-2 text-xs font-normal text-texto-suave">(encerrado)</span>}
                    {l.incluiFolha ? <span className="sr-only">, inclui folha prevista de {reais(l.incluiFolha)}</span> : null}
                  </th>
                  {colunas.map((c) => (
                    <td key={c.chave} className="whitespace-nowrap border-l border-borda px-3 py-2 text-right align-top">
                      <Celula c={l.celulas[c.chave] ?? null} total={c.tipo !== 'servico'} resultado={l.tipo === 'resultado'} />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <style>{`@media print { @page { size: landscape; margin: 10mm; } table.resultado-plano { font-size: 9pt; } table.resultado-plano thead { display: table-header-group; } table.resultado-plano tr { break-inside: avoid; } table.resultado-plano th, table.resultado-plano td { position: static !important; } }`}</style>
    </div>
  );
}
