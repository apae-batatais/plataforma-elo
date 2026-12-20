import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { descobrirInstituicoes, escolhaPendente, ordenarPelaUltima } from '@/plataforma/entrada';
import { configGeral } from '@/plataforma/instituicao';
import { Aviso } from '@/ui/aviso';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { MarcaElo } from '@/ui/marca';
import { escolherInstituicao, sair } from '../../acoes-sessao';

export const metadata: Metadata = { title: 'Escolher a instituição' };

/** Depois do login, só para quem tem acesso a mais de uma instituição (ADR-052). */
export default async function EscolherInstituicao({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const pendente = await escolhaPendente();
  if (!pendente) redirect('/entrar');
  const { instituicoes } = await descobrirInstituicoes(pendente.email, pendente.hd).catch(() => ({ instituicoes: [] }));
  if (!instituicoes.length) redirect('/entrar');
  const lista = await ordenarPelaUltima(instituicoes);
  const erro = (await searchParams).erro;
  const demonstracao = configGeral().modo === 'demonstracao';

  return (
    <main className="mx-auto flex min-h-[calc(100vh-2.5rem)] max-w-xl flex-col justify-center px-5 py-10">
      <MarcaElo instituicao="Plataforma para organizações da sociedade civil" tom="tema" />
      <h1 className="mt-8 text-2xl font-bold">Em qual instituição você quer entrar?</h1>
      <p className="mt-1.5 text-texto-suave">Seu e-mail tem acesso a mais de uma. Você poderá trocar depois, pelo menu da pessoa.</p>
      {erro && (
        <div className="mt-4">
          <Aviso tipo="erro" titulo="Não foi possível abrir esta instituição agora">
            Tente de novo. Se o acesso foi encerrado, fale com a administração da instituição.
          </Aviso>
        </div>
      )}
      <ul className="mt-6 space-y-2">
        {lista.map((i, n) => (
          <li key={i.codigo}>
            <form action={escolherInstituicao}>
              <input type="hidden" name="instituicao" value={i.codigo} />
              <BotaoEnviar
                variante={n === 0 ? 'primario' : 'secundario'}
                enviando="Entrando…"
                className="!h-auto !w-full !justify-between !rounded-lg !px-4 !py-3 text-left"
              >
                <span className="font-semibold">{i.nome}</span>
                <span className="text-sm">Entrar</span>
              </BotaoEnviar>
            </form>
          </li>
        ))}
      </ul>
      <form action={sair} className="mt-8">
        <button className="text-sm text-texto-suave underline hover:text-texto">Sair</button>
      </form>
      {demonstracao && <p className="mt-6 text-xs text-texto-suave">Demonstração: instituições e pessoa fictícias.</p>}
    </main>
  );
}
