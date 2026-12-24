import Link from 'next/link';
import type { AgendaDaSemana } from '@/plataforma/agenda-da-semana';
import { nomeDoApp } from '@/plataforma/agenda';
import { Aviso } from '@/ui/aviso';
import { LinkBotao } from '@/ui/botao';
import { IconeAtencao } from '@/ui/icones';
import { EstadoVazio } from '@/ui/pagina';
import { Etiqueta } from '@/ui/pagina';

const dia = (d: string) => new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));

export function BlocoAgenda({ agenda }: { agenda: AgendaDaSemana | null }) {
  return (
    <section aria-labelledby="t-agenda">
      <h2 id="t-agenda" className="text-lg font-bold">
        Agenda da semana
      </h2>
      <div className="mt-3 space-y-3">
        {agenda === null || agenda.falhas.length > 0 ? (
          <Aviso tipo="atencao">
            Não foi possível ler {agenda === null ? 'a agenda' : `a agenda de ${agenda.falhas.join(', ')}`} agora. Tente de novo mais tarde.
          </Aviso>
        ) : null}
        {agenda && agenda.itens.length === 0 && agenda.falhas.length === 0 ? (
          <EstadoVazio titulo="Nada seu vence nesta semana." acao={<LinkBotao href="/agenda" variante="secundario">Ver agenda completa</LinkBotao>} />
        ) : null}
        {agenda && agenda.itens.length > 0 && (
          <div className="overflow-hidden rounded-cartao border border-borda bg-superficie">
            <ul className="divide-y divide-borda">
              {agenda.itens.map((i) => (
                <li key={`${i.app}|${i.href}|${i.titulo}`} data-app={i.app}>
                  <Link href={i.href} className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 hover:bg-destaque-suave">
                    <span className="w-28 shrink-0 text-sm font-semibold tabular-nums first-letter:uppercase">{i.data ? dia(i.data) : ''}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{i.titulo}</span>
                      <span className="block text-xs text-texto-suave">{nomeDoApp(i.app)}</span>
                    </span>
                    {i.atrasada && (
                      <Etiqueta tipo="erro">
                        <IconeAtencao tamanho={14} />
                        <span className="ml-1">Atrasada</span>
                      </Etiqueta>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="flex flex-wrap items-center justify-between gap-2 border-t border-borda px-5 py-2 text-sm">
              <span className="text-texto-suave">{agenda.semMostrar > 0 ? `Mais ${agenda.semMostrar} ${agenda.semMostrar === 1 ? 'item' : 'itens'} na agenda completa.` : ''}</span>
              <Link href="/agenda" className="inline-flex min-h-11 items-center font-semibold text-destaque hover:underline">
                Ver agenda completa
              </Link>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
