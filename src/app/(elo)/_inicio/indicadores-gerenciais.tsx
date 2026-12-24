import Link from 'next/link';
import type { ReactNode } from 'react';
import type { IndicadoresGerenciais } from '@/plataforma/indicadores-gerenciais';
import { horasUteis, tituloDaExecucao, tituloDoTempo } from '@/plataforma/textos-do-inicio';
import { Aviso } from '@/ui/aviso';
import { formatarValor } from '@/ui/formato';
import { Indicadores } from '@/ui/graficos';
import { IconeAtencao, IconeCerto, IconeSeta } from '@/ui/icones';
import { NumeroQueConta } from '@/ui/numero-que-conta';

function Cartao({ app, href, titulo, rotuloLink, children }: { app: string; href: string; titulo: string; rotuloLink: string; children: ReactNode }) {
  return (
    <li data-app={app} className="cartao-brilho rounded-cartao border border-borda bg-superficie">
      <Link href={href} className="group block rounded-cartao p-5">
        <h3 className="text-lg font-bold text-texto">{titulo}</h3>
        <div className="mt-4">{children}</div>
        <span className="mt-4 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-destaque group-hover:underline">
          {rotuloLink}
          <IconeSeta tamanho={16} />
        </span>
      </Link>
    </li>
  );
}

/** Faixa "Indicadores": só os cartões que a pessoa pode ver (sem permissão, o cartão nem aparece). */
export function FaixaDeIndicadores({ ind }: { ind: IndicadoresGerenciais }) {
  const { tempo, execucao } = ind;
  if (!tempo && !execucao) return null;
  return (
    <section aria-labelledby="t-indicadores">
      <h2 id="t-indicadores" className="text-lg font-bold">
        Indicadores
      </h2>
      <ul className="mt-3 grid gap-4 md:grid-cols-2">
        {tempo?.estado === 'erro' && (
          <li>
            <Aviso tipo="atencao">Não foi possível ler o tempo de atendimento agora. Tente de novo mais tarde.</Aviso>
          </li>
        )}
        {tempo?.estado === 'ok' && (
          <Cartao app="requisicoes" href="/requisicoes/painel" titulo={tituloDoTempo(tempo.dado)} rotuloLink="Ver o painel de prazos">
            {tempo.dado.mediaHoras === null ? (
              <p className="text-texto-suave">
                <span className="text-4xl font-bold text-texto">—</span>
                <span className="mt-1 block">Nenhuma requisição concluída nos últimos 3 meses.</span>
              </p>
            ) : (
              <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
                <span className="text-4xl font-bold tabular-nums">
                  <NumeroQueConta texto={horasUteis(tempo.dado.mediaHoras)} />
                </span>
                <div className="space-y-1 text-sm">
                  <p className={`flex items-center gap-1 font-semibold ${tempo.dado.dentroDoCombinado ? 'text-sucesso' : 'text-erro'}`}>
                    {tempo.dado.dentroDoCombinado ? <IconeCerto tamanho={16} /> : <IconeAtencao tamanho={16} />}
                    {tempo.dado.dentroDoCombinado ? 'Dentro do prazo combinado' : 'Acima do prazo combinado'}
                  </p>
                  {tempo.dado.referenciaHoras !== null && <p className="text-texto-suave">Prazo combinado: {horasUteis(tempo.dado.referenciaHoras)}</p>}
                  {tempo.dado.pct !== null && <p className="text-texto-suave">{formatarValor(tempo.dado.pct, 'pct')} concluídas dentro do prazo</p>}
                </div>
              </div>
            )}
          </Cartao>
        )}
        {execucao?.estado === 'erro' && (
          <li>
            <Aviso tipo="atencao">Não foi possível ler a execução orçamentária agora. Tente de novo mais tarde.</Aviso>
          </li>
        )}
        {execucao?.estado === 'ok' && (
          <Cartao app="orcamento" href="/orcamento/execucao/painel" titulo={tituloDaExecucao(execucao.dado)} rotuloLink="Ver o painel de execução">
            <Indicadores
              itens={execucao.dado.medidas.map((m) => ({
                nome: m.nome,
                valor: m.execucao,
                explicacao: m.execucao === null ? 'Sem Previsão aprovada para comparar.' : `Executado contra a Previsão aprovada de ${execucao.dado.ano}.`,
                anteriores: [],
              }))}
            />
          </Cartao>
        )}
      </ul>
    </section>
  );
}
