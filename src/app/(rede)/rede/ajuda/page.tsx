import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { assuntoDaRede } from '@/app/(elo)/ajuda/assunto-rede';
import { administradorDaRedeLogado } from '@/plataforma/sessao-rede';
import { LinkBotao } from '@/ui/botao';
import { CabecalhoPagina } from '@/ui/pagina';

export const metadata: Metadata = { title: 'Manual da rede' };

/** Manual da Administração da rede: o mesmo assunto do manual completo (`/ajuda/manual`), da mesma fonte (ADR-040). */
export default async function ManualDaRede() {
  const adm = await administradorDaRedeLogado();
  if (!adm) redirect('/rede/entrar');
  const s = assuntoDaRede();
  return (
    <div className="mx-auto max-w-3xl">
      <CabecalhoPagina
        trilha={[{ rotulo: 'Instituições', href: '/rede' }, { rotulo: 'Manual da rede' }]}
        titulo={s.titulo}
        descricao={s.resumo}
        acoes={
          <LinkBotao href="/rede" variante="secundario">
            Voltar para a Rede
          </LinkBotao>
        }
      />
      <div className="text-[0.95rem] leading-relaxed">{s.conteudo}</div>
    </div>
  );
}
