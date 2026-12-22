/** Moldura das páginas públicas do candidato: mesma identidade visual do Elo, sem o menu de colaborador. */
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Aviso } from '@/ui/aviso';
import { MarcaElo } from '@/ui/marca';

export function Moldura({ instituicao, titulo, descricao, children, sair }: { instituicao: string; titulo: string; descricao?: ReactNode; children: ReactNode; sair?: ReactNode }) {
  return (
    <div className="min-h-screen bg-fundo">
      <header className="flex items-center justify-between border-b border-borda bg-superficie px-5 py-3">
        <MarcaElo instituicao={instituicao} tom="tema" />
        {sair}
      </header>
      <main className="mx-auto w-full max-w-2xl px-5 py-8">
        <h1 className="text-2xl font-bold">{titulo}</h1>
        {descricao && <p className="mt-1.5 text-texto-suave">{descricao}</p>}
        <div className="mt-6 space-y-5">{children}</div>
      </main>
    </div>
  );
}

/** Mensagem de `?erro=` e `?ok=` do endereço. */
export function Mensagens({ erro, ok }: { erro?: string; ok?: string }) {
  return (
    <>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {ok && <Aviso tipo="sucesso">{ok}</Aviso>}
    </>
  );
}

export const link = 'font-semibold text-destaque hover:underline';

/** Atalhos do candidato logado e o botão de sair, no cabeçalho das páginas dele. */
export function BarraDoCandidato({ sair, atual, rotas = (c) => c }: { sair: ReactNode; atual: 'inicio' | 'curriculo' | 'vagas' | 'candidaturas'; rotas?: (caminho: string) => string }) {
  const itens = [
    { id: 'inicio', href: rotas('/talentos-vagas'), rotulo: 'Início' },
    { id: 'curriculo', href: rotas('/talentos-vagas/curriculo'), rotulo: 'Meu currículo' },
    { id: 'vagas', href: rotas('/talentos-vagas/vagas'), rotulo: 'Vagas' },
    { id: 'candidaturas', href: rotas('/talentos-vagas/candidaturas'), rotulo: 'Minhas candidaturas' },
  ];
  return (
    <nav aria-label="Páginas do candidato" className="flex flex-wrap items-center gap-1">
      {itens.map((i) => (
        <Link key={i.id} href={i.href} aria-current={i.id === atual ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-campo px-3 text-sm font-semibold hover:bg-fundo ${i.id === atual ? 'text-destaque underline underline-offset-4' : ''}`}>
          {i.rotulo}
        </Link>
      ))}
      {sair}
    </nav>
  );
}
