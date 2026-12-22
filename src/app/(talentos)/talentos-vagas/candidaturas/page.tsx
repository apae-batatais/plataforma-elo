import Link from 'next/link';
import { redirect } from 'next/navigation';
import { minhasCandidaturas } from '@/modulos/talentos/aplicacao/candidatura';
import { BarraDoCandidato, Mensagens, Moldura, link } from '@/modulos/talentos/telas/moldura';
import { aplicacaoDoTalentos, candidatoLogado, rotasDoTalentos } from '@/plataforma/talentos';
import { Botao } from '@/ui/botao';
import { EstadoVazio, Etiqueta } from '@/ui/pagina';
import { Indisponivel } from '../indisponivel';
import { acaoSair } from '../acoes';

export const metadata = { title: 'Minhas candidaturas' };

const TIPO = { em_andamento: 'info', aprovado: 'sucesso', reprovado: 'neutro', desistiu: 'neutro' } as const;

export default async function MinhasCandidaturas({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const rt = await rotasDoTalentos();
  const app = await aplicacaoDoTalentos();
  if (!app) return <Indisponivel />;
  const c = await candidatoLogado();
  if (!c) redirect(rt('/talentos-vagas/entrar'));
  const { erro, ok } = await searchParams;
  const lista = await minhasCandidaturas(app.planilhas, { tipo: 'candidato', candidatoId: c.id });

  return (
    <Moldura
      instituicao={app.instituicao.nome}
      titulo="Minhas candidaturas"
      descricao="A fase em que cada candidatura está. A instituição avisa por aqui quando a fase mudar."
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
      {lista.length === 0 ? (
        <EstadoVazio titulo="Você ainda não se candidatou" acao={<Link href={rt('/talentos-vagas/vagas')} className={link}>Ver vagas disponíveis</Link>}>
          Quando se candidatar, a candidatura aparece aqui com a fase atual.
        </EstadoVazio>
      ) : (
        <ul className="space-y-3">
          {lista.map((x) => (
            <li key={x.id} className="space-y-2 rounded-lg border border-borda bg-superficie p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">{x.vagaTitulo}</h2>
                <Etiqueta tipo={TIPO[x.situacao]}>{x.situacaoRotulo}</Etiqueta>
              </div>
              <p className="text-sm text-texto-suave">
                {x.tipo === 'banco_talentos' ? 'Banco de talentos · ' : ''}Fase atual: <strong className="text-texto">{x.fase}</strong>
              </p>
              {x.questionarioPendente && (
                <p className="text-sm">
                  Falta responder o questionário. <Link href={rt(`/talentos-vagas/candidaturas/${x.id}`)} className={link}>Responder agora</Link>
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Moldura>
  );
}
