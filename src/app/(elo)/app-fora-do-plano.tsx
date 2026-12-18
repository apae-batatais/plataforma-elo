import { obterAplicacao } from '@/plataforma/aplicacao';
import { desligadosPorPlano } from '@/plataforma/apps-liberados';
import { Aviso } from '@/ui/aviso';
import { LinkBotao } from '@/ui/botao';

/**
 * Bloqueio de um app que não faz parte do plano da instituição (ADR-048). Devolve a tela de aviso, sem nenhum dado
 * do app, ou `null` quando o app está liberado. Os dados do app continuam guardados: ao contratar de novo, tudo volta.
 */
export async function bloqueioDoPlano(idDoApp: string) {
  const { instituicao } = await obterAplicacao();
  if (!desligadosPorPlano(instituicao.appsLiberados).has(idDoApp)) return null;
  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-[1.75rem] font-bold leading-tight">Este app não faz parte do plano da instituição</h1>
      <Aviso tipo="atencao">Os dados dele continuam guardados. Para incluir o app no plano, fale com a Administração da rede.</Aviso>
      <LinkBotao href="/">Voltar ao início</LinkBotao>
    </section>
  );
}
