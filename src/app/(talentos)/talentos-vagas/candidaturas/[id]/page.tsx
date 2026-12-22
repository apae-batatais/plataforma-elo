import Link from 'next/link';
import { redirect } from 'next/navigation';
import { questionarioDaCandidatura } from '@/modulos/talentos/aplicacao/candidatura';
import { ErroTalentos } from '@/modulos/talentos/dominio/regras';
import { BarraDoCandidato, Mensagens, Moldura, link } from '@/modulos/talentos/telas/moldura';
import { aplicacaoDoTalentos, candidatoLogado, rotasDoTalentos } from '@/plataforma/talentos';
import { Botao } from '@/ui/botao';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { Aviso } from '@/ui/aviso';
import { Indisponivel } from '../../indisponivel';
import { acaoResponderQuestionario, acaoSair } from '../../acoes';

export const metadata = { title: 'Questionário' };

const ESCALA = [
  { v: 1, r: 'Discordo totalmente' },
  { v: 2, r: 'Discordo' },
  { v: 3, r: 'Nem concordo nem discordo' },
  { v: 4, r: 'Concordo' },
  { v: 5, r: 'Concordo totalmente' },
];

export default async function Questionario({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const rt = await rotasDoTalentos();
  const app = await aplicacaoDoTalentos();
  if (!app) return <Indisponivel />;
  const c = await candidatoLogado();
  if (!c) redirect(rt('/talentos-vagas/entrar'));
  const { id } = await params;
  const { erro, ok } = await searchParams;
  let dados: Awaited<ReturnType<typeof questionarioDaCandidatura>>;
  try {
    dados = await questionarioDaCandidatura(app.planilhas, { tipo: 'candidato', candidatoId: c.id }, id);
  } catch (e) {
    if (e instanceof ErroTalentos) redirect(rt('/talentos-vagas/candidaturas'));
    throw e;
  }

  return (
    <Moldura
      instituicao={app.instituicao.nome}
      titulo={`Questionário: ${dados.vagaTitulo}`}
      descricao="Não há resposta certa ou errada. Diga o quanto você concorda com cada frase."
      sair={
        <BarraDoCandidato
          rotas={rt}
          atual="candidaturas"
          sair={
            <form action={acaoSair}>
              <Botao type="submit" variante="fantasma">Sair</Botao>
            </form>
          }
        />
      }
    >
      <Mensagens erro={erro} ok={ok} />
      {dados.perguntas.length === 0 ? (
        <Aviso tipo="info" titulo="Nada a responder">
          Você já enviou o questionário desta candidatura (ou ela não tem perguntas). <Link href={rt('/talentos-vagas/candidaturas')} className={link}>Voltar para minhas candidaturas</Link>
        </Aviso>
      ) : (
        <form action={acaoResponderQuestionario} className="space-y-6">
          <input type="hidden" name="candidatura_id" value={id} />
          {dados.perguntas.map((q, i) => (
            <fieldset key={q.id} className="space-y-2 rounded-lg border border-borda bg-superficie p-4">
              <legend className="px-1 font-semibold">{i + 1}. {q.texto}</legend>
              <input type="hidden" name="pergunta_id" value={q.id} />
              {ESCALA.map((e) => (
                <label key={e.v} className="flex min-h-11 items-center gap-2 text-sm">
                  <input type="radio" name={`resposta_${q.id}`} value={e.v} required className="size-4" /> {e.v} · {e.r}
                </label>
              ))}
            </fieldset>
          ))}
          <p className="text-sm text-texto-suave">Depois de enviar, as respostas não podem ser alteradas.</p>
          <BotaoEnviar enviando="Enviando…">Enviar respostas</BotaoEnviar>
        </form>
      )}
    </Moldura>
  );
}
