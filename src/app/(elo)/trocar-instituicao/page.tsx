import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { instituicoesParaTroca, ordenarPelaUltima } from '@/plataforma/entrada';
import { usuarioLogado } from '@/plataforma/sessao';
import { Aviso } from '@/ui/aviso';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { trocarInstituicao } from '../acoes-sessao';

export const metadata: Metadata = { title: 'Trocar de instituição' };

/** Troca de instituição sem novo login (ADR-052). Só para quem tem acesso a mais de uma. */
export default async function TrocarInstituicao({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  const atual = (await obterAplicacao()).instituicao.codigo;
  const possiveis = await instituicoesParaTroca(usuario.email).catch(() => []);
  const lista = await ordenarPelaUltima(possiveis);
  const erro = (await searchParams).erro;
  const outras = lista.filter((i) => i.codigo !== atual);

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-2xl font-bold">Trocar de instituição</h1>
      <p className="mt-1.5 text-texto-suave">Você troca sem entrar de novo com o Google. O que você não salvou na tela atual será perdido.</p>
      {erro && (
        <div className="mt-4">
          <Aviso tipo="erro" titulo="Não foi possível trocar de instituição">
            O seu acesso a essa instituição pode ter sido encerrado. Você continua na instituição atual; fale com a administração da outra instituição.
          </Aviso>
        </div>
      )}
      {!outras.length && !erro && (
        <div className="mt-4">
          <Aviso tipo="info" titulo="Só há uma instituição com o seu acesso">
            Se você deveria ter acesso a outra, peça à administração dela para cadastrar o seu e-mail.
          </Aviso>
        </div>
      )}
      <ul className="mt-6 space-y-2">
        {lista.map((i) =>
          i.codigo === atual ? (
            <li key={i.codigo} className="flex items-center justify-between rounded-lg border border-borda bg-superficie-2 px-4 py-3" aria-current="true">
              <span className="font-semibold">{i.nome}</span>
              <span className="text-sm text-texto-suave">Atual</span>
            </li>
          ) : (
            <li key={i.codigo}>
              <form action={trocarInstituicao}>
                <input type="hidden" name="instituicao" value={i.codigo} />
                <BotaoEnviar variante="secundario" enviando="Trocando…" className="!h-auto !w-full !justify-between !rounded-lg !px-4 !py-3 text-left">
                  <span className="font-semibold">{i.nome}</span>
                  <span className="text-sm">Entrar</span>
                </BotaoEnviar>
              </form>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}
