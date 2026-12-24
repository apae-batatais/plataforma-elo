import Link from 'next/link';
import type { Pendencia } from '@/plataforma/pendencias-da-pessoa';
import { agruparPendencias } from '@/plataforma/pendencias';
import { iconeDoApp } from '@/plataforma/icones-dos-apps';
import { Aviso } from '@/ui/aviso';
import { ICONES, IconeAtencao, IconeCerto, IconeSeta } from '@/ui/icones';
import { Etiqueta } from '@/ui/pagina';

/** Uma linha por app: contagem, a primeira pendência e "Ver tudo" (decisão da especificação, regra 1). */
export function BlocoPendencias({ pendencias, falhas, apps, vencidas }: { pendencias: Pendencia[]; falhas: string[]; apps: { id: string; nome: string; rota: string }[]; vencidas: ReadonlySet<string> }) {
  const grupos = agruparPendencias(pendencias, apps.map((x) => x.id));
  return (
    <section aria-labelledby="t-atencao">
      <h2 id="t-atencao" className="text-lg font-bold">
        Precisa da sua atenção
      </h2>
      <div className="mt-3 space-y-3">
        {falhas.length > 0 && <Aviso tipo="atencao">Não foi possível ler as pendências de {falhas.join(', ')} agora. Tente de novo mais tarde.</Aviso>}
        {grupos.length === 0 ? (
          falhas.length === 0 && (
            <p className="flex items-center gap-3 rounded-cartao border border-borda bg-superficie px-5 py-4 text-texto-suave">
              <span className="flex size-8 items-center justify-center rounded-full bg-sucesso-fundo text-sucesso">
                <IconeCerto tamanho={18} />
              </span>
              Nada pendente por aqui.
            </p>
          )
        ) : (
          <ul className="space-y-3">
            {grupos.map((g) => {
              const nome = (g.app && apps.find((x) => x.id === g.app)?.nome) || 'Plataforma';
              const Icone = ICONES[g.app ? iconeDoApp(g.app) : 'acessos'];
              const primeira = g.itens[0];
              const venceu = !!g.app && vencidas.has(g.app);
              return (
                <li key={g.app ?? 'plataforma'} data-app={g.app ?? undefined} className="rounded-cartao border border-borda bg-superficie p-4">
                  <div className="flex items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-destaque-suave text-destaque">
                      <Icone tamanho={20} />
                    </span>
                    <h3 className="font-bold">{nome}</h3>
                    {venceu && (
                      <Etiqueta tipo="erro">
                        <IconeAtencao tamanho={14} />
                        <span className="ml-1">Vencida</span>
                      </Etiqueta>
                    )}
                    <span className="ml-auto text-sm text-texto-suave">
                      {g.itens.length} {g.itens.length === 1 ? 'pendência' : 'pendências'}
                    </span>
                  </div>
                  <p className="mt-2 font-semibold">{primeira.texto}</p>
                  <p className="text-sm text-texto-suave">{primeira.detalhe}</p>
                  {primeira.acao && (
                    <Link href={g.itens.length === 1 ? primeira.href : (apps.find((x) => x.id === g.app)?.rota ?? primeira.href)} className="mt-1 inline-flex min-h-11 items-center gap-1 rounded-md px-1 text-sm font-semibold text-destaque hover:underline">
                      {g.itens.length === 1 ? primeira.acao : 'Ver tudo'}
                      <IconeSeta tamanho={16} />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
