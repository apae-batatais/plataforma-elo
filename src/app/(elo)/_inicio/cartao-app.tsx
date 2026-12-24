import Link from 'next/link';
import type { ReactNode } from 'react';
import { IconeAtencao, IconeSeta } from '@/ui/icones';
import { appDoCaminho } from '@/ui/cor-do-app';
import { Etiqueta } from '@/ui/pagina';

export function CartaoApp({
  href,
  icone,
  nome,
  descricao,
  atalhos,
  vencida = false,
  neutro = false,
}: {
  href: string;
  icone: ReactNode;
  nome: string;
  descricao: string;
  atalhos?: { rotulo: string; href: string; vencida?: boolean }[];
  /** Família de apps: o cartão usa a cor padrão, não a de um app só. */
  neutro?: boolean;
  /** Pendência com prazo vencida neste app: anel que pulsa (o alerta também vai escrito, com ícone). */
  vencida?: boolean;
}) {
  return (
    <li data-app={neutro ? undefined : appDoCaminho(href)} className={`cartao-brilho flex h-full flex-col rounded-cartao border border-borda bg-superficie ${vencida ? 'anel-pulsante' : ''}`}>
      <Link href={href} className="group flex flex-1 gap-4 rounded-t-cartao p-5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-destaque-suave text-destaque">{icone}</span>
        <span className="min-w-0">
          <span className="flex items-center gap-1 text-lg font-bold text-texto group-hover:text-destaque">
            {nome}
            <IconeSeta tamanho={18} className="transition-transform group-hover:translate-x-0.5" />
          </span>
          <span className="mt-0.5 block text-sm text-texto-suave">{descricao}</span>
          {vencida && (
            <span className="mt-2 block">
              <Etiqueta tipo="erro">
                <IconeAtencao tamanho={14} />
                <span className="ml-1">Pendência vencida</span>
              </Etiqueta>
            </span>
          )}
        </span>
      </Link>
      {atalhos && atalhos.length > 0 && (
        <ul className="mt-auto flex flex-wrap gap-x-4 gap-y-1 border-t border-borda px-5 py-3 text-sm">
          {atalhos.map((a) => (
            <li key={a.href}>
              <Link href={a.href} data-app={neutro ? appDoCaminho(a.href) : undefined} className="inline-flex min-h-11 items-center gap-1 font-semibold text-destaque hover:underline">
                {a.rotulo}
                {a.vencida && (
                  <>
                    <IconeAtencao tamanho={14} />
                    <span className="text-xs font-bold text-erro">pendência vencida</span>
                  </>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
