/** Moldura das páginas públicas do candidato: mesma identidade visual do Elo, sem o menu de colaborador. */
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
