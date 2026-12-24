import Link from 'next/link';
import { FRASES_AFIRMATIVAS, lerDivulgacaoPublica, vagasEmDestaque } from '@/modulos/talentos/aplicacao/divulgacao';
import { Beneficios } from '@/modulos/talentos/telas/beneficios';
import { Depoimentos } from '@/modulos/talentos/telas/depoimentos';
import { NumerosDeImpacto } from '@/modulos/talentos/telas/numeros-de-impacto';
import { Carrossel } from '@/modulos/talentos/telas/carrossel';
import { BarraDoCandidato, link } from '@/modulos/talentos/telas/moldura';
import { aplicacaoDoTalentos, candidatoLogado, rotasDoTalentos } from '@/plataforma/talentos';
import { Aviso } from '@/ui/aviso';
import { Botao, LinkBotao } from '@/ui/botao';
import { MarcaElo } from '@/ui/marca';
import { EstadoVazio } from '@/ui/pagina';
import { acaoSair } from './acoes';
import { Indisponivel } from './indisponivel';

export const metadata = { title: 'Venha trabalhar com a gente' };

const secao = 'space-y-3';
const titulo2 = 'text-xl font-semibold';

/** Texto simples: quebras de linha viram parágrafos; nunca HTML. */
const Paragrafos = ({ texto }: { texto: string }) => (
  <>
    {texto.split(/\n+/).filter(Boolean).map((t, k) => (
      <p key={k}>{t}</p>
    ))}
  </>
);

export default async function Divulgacao() {
  const rt = await rotasDoTalentos();
  const app = await aplicacaoDoTalentos();
  if (!app) return <Indisponivel />;
  const c = await candidatoLogado();
  const d = await lerDivulgacaoPublica(app.planilhas);
  let vagas: Awaited<ReturnType<typeof vagasEmDestaque>> = [];
  let erroVagas = false;
  try {
    vagas = await vagasEmDestaque(app.planilhas);
  } catch {
    erroVagas = true;
  }
  const acoes = c ? (
    <div className="flex flex-col gap-2 sm:flex-row">
      <LinkBotao href={rt('/talentos-vagas/curriculo')} className="w-full sm:w-auto">Ir para meu currículo</LinkBotao>
      <LinkBotao href={rt('/talentos-vagas/candidaturas')} variante="secundario" className="w-full sm:w-auto">Minhas candidaturas</LinkBotao>
    </div>
  ) : (
    <div className="flex flex-col gap-2 sm:flex-row">
      <LinkBotao href={rt('/talentos-vagas/cadastro')} className="w-full sm:w-auto">Criar minha conta</LinkBotao>
      <LinkBotao href={rt('/talentos-vagas/entrar')} variante="secundario" className="w-full sm:w-auto">Entrar</LinkBotao>
    </div>
  );

  return (
    <div className="min-h-screen bg-fundo">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-10 focus:rounded-campo focus:bg-superficie focus:px-3 focus:py-2">Pular para o conteúdo</a>
      <header className="flex items-center justify-between border-b border-borda bg-superficie px-5 py-3">
        <MarcaElo instituicao={app.instituicao.nome} tom="tema" />
        {c ? (
          <BarraDoCandidato
            rotas={rt}
            atual="inicio"
            sair={
              <form action={acaoSair}>
                <Botao type="submit" variante="fantasma">Sair</Botao>
              </form>
            }
          />
        ) : (
          <Link href={rt('/talentos-vagas/entrar')} className={link}>Entrar</Link>
        )}
      </header>
      {d.imagens.length > 0 && (
        <div className="mx-auto w-full max-w-4xl px-5 pt-6">
          <Carrossel imagens={d.imagens.map((i) => ({ ...i, url: rt(i.url) }))} />
        </div>
      )}
      <main id="conteudo" className="mx-auto w-full max-w-4xl space-y-10 px-5 py-8">
        <section className={secao} aria-labelledby="inicio">
          <h1 id="inicio" className="text-3xl font-bold">{d.titulo}</h1>
          <p className="text-lg text-texto-suave">{FRASES_AFIRMATIVAS[0]}</p>
          {acoes}
        </section>

        <section className={secao} aria-labelledby="processo">
          <h2 id="processo" className={titulo2}>Como é o processo seletivo</h2>
          <div className="space-y-2"><Paragrafos texto={d.processoSeletivo} /></div>
          <ul className="list-disc space-y-1 pl-5">
            {FRASES_AFIRMATIVAS.slice(1).map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </section>

        {d.missao && (
          <section className={secao} aria-labelledby="quem-somos">
            <h2 id="quem-somos" className={titulo2}>Quem somos</h2>
            <div className="space-y-2"><Paragrafos texto={d.missao} /></div>
          </section>
        )}

        <Depoimentos itens={d.depoimentos} />
        <NumerosDeImpacto itens={d.numeros} />
        <Beneficios itens={d.beneficios} />

        <section className={secao} aria-labelledby="vagas">
          <h2 id="vagas" className={titulo2}>Vagas em destaque</h2>
          {erroVagas ? (
            <Aviso tipo="erro">Não foi possível mostrar as vagas agora. Tente de novo em instantes.</Aviso>
          ) : vagas.length === 0 ? (
            <EstadoVazio titulo="Nenhuma vaga aberta agora">Entre no banco de talentos para ser lembrado quando surgir uma.</EstadoVazio>
          ) : (
            <ul className="space-y-3">
              {vagas.map((v) => (
                <li key={v.id}>
                  <Link href={rt('/talentos-vagas/vagas')} className="block space-y-1 rounded-lg border border-borda bg-superficie p-4 hover:border-destaque">
                    <span className="block font-semibold">{v.titulo}</span>
                    {v.cargo && <span className="block text-sm text-texto-suave">Cargo: {v.cargo}</span>}
                    {v.resumo && <span className="block text-sm">{v.resumo}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <p>
            <Link href={rt('/talentos-vagas/vagas')} className={link}>Ver todas as vagas e o banco de talentos</Link>
          </p>
        </section>

        <section className={secao} aria-labelledby="como">
          <h2 id="como" className={titulo2}>Como se candidatar</h2>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Crie sua conta e confirme o e-mail.</li>
            <li>Preencha o currículo.</li>
            <li>Escolha uma vaga ou entre no banco de talentos.</li>
          </ol>
          {acoes}
        </section>
      </main>
    </div>
  );
}
