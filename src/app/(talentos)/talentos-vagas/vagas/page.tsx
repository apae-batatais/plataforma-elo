import Link from 'next/link';
import { vagasAbertas } from '@/modulos/talentos/aplicacao/candidatura';
import { BarraDoCandidato, Mensagens, Moldura, link } from '@/modulos/talentos/telas/moldura';
import { aplicacaoDoTalentos, candidatoLogado, rotasDoTalentos } from '@/plataforma/talentos';
import { Botao } from '@/ui/botao';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { EstadoVazio, Etiqueta } from '@/ui/pagina';
import { Indisponivel } from '../indisponivel';
import { acaoCandidatar, acaoSair } from '../acoes';

export const metadata = { title: 'Vagas disponíveis' };

const cartao = 'space-y-2 rounded-lg border border-borda bg-superficie p-4';

export default async function Vagas({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const rt = await rotasDoTalentos();
  const app = await aplicacaoDoTalentos();
  if (!app) return <Indisponivel />;
  const c = await candidatoLogado();
  const { erro, ok } = await searchParams;
  const todas = await vagasAbertas(app.planilhas);
  const vagas = todas.filter((v) => v.tipo === 'vaga');
  const bancos = todas.filter((v) => v.tipo === 'banco_talentos');

  const acao = (id: string, rotulo: string) =>
    c ? (
      <form action={acaoCandidatar}>
        <input type="hidden" name="vaga_id" value={id} />
        <BotaoEnviar enviando="Enviando…">{rotulo}</BotaoEnviar>
      </form>
    ) : (
      <Link href={rt('/talentos-vagas/entrar')} className={link}>Entrar para me candidatar</Link>
    );

  return (
    <Moldura
      instituicao={app.instituicao.nome}
      titulo="Vagas disponíveis"
      descricao="Veja as vagas abertas. Ao se candidatar, você responde um questionário curto e acompanha tudo em “Minhas candidaturas”."
      sair={
        c ? (
          <BarraDoCandidato
            rotas={rt}
            atual="vagas"
            sair={
              <form action={acaoSair}>
                <Botao type="submit" variante="fantasma">Sair</Botao>
              </form>
            }
          />
        ) : (
          <Link href={rt('/talentos-vagas/entrar')} className={link}>Entrar</Link>
        )
      }
    >
      <Mensagens erro={erro} ok={ok} />
      <section className="space-y-3" aria-labelledby="vagas">
        <h2 id="vagas" className="text-lg font-semibold">Vagas abertas</h2>
        {vagas.length === 0 ? (
          <EstadoVazio titulo="Nenhuma vaga aberta agora">Quando a instituição abrir uma vaga, ela aparece aqui. Você pode entrar no banco de talentos abaixo.</EstadoVazio>
        ) : (
          vagas.map((v) => (
            <article key={v.id} className={cartao}>
              <h3 className="font-semibold">{v.titulo}</h3>
              {v.cargo && <p className="text-sm text-texto-suave">Cargo: {v.cargo}</p>}
              {v.descricao && <p className="text-sm">{v.descricao}</p>}
              {acao(v.id, 'Candidatar-se')}
            </article>
          ))
        )}
      </section>
      <section className="space-y-3" aria-labelledby="banco">
        <h2 id="banco" className="text-lg font-semibold">Banco de talentos</h2>
        <p className="text-sm text-texto-suave">Sem vaga específica: deixe o seu perfil guardado para quando surgir uma oportunidade.</p>
        {bancos.length === 0 ? (
          <EstadoVazio titulo="Nenhum banco de talentos aberto agora">A instituição ainda não abriu o banco de talentos. Volte mais tarde.</EstadoVazio>
        ) : (
          bancos.map((v) => (
            <article key={v.id} className={cartao}>
              <h3 className="flex flex-wrap items-center gap-2 font-semibold">{v.titulo} <Etiqueta tipo="info">Banco de talentos</Etiqueta></h3>
              {v.cargo && <p className="text-sm text-texto-suave">Cargo: {v.cargo}</p>}
              {v.descricao && <p className="text-sm">{v.descricao}</p>}
              {acao(v.id, 'Entrar no banco de talentos')}
            </article>
          ))
        )}
      </section>
    </Moldura>
  );
}
