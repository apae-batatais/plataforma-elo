import { redirect } from 'next/navigation';
import { menuDoUsuario } from '@/nucleo/modulos/registro';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { desligadosPorPlano } from '@/plataforma/apps-liberados';
import { APPS_PLANEJADOS } from '@/plataforma/apps-planejados';
import { lerAgendaDaSemana } from '@/plataforma/agenda-da-semana';
import { lerIndicadoresGerenciais } from '@/plataforma/indicadores-gerenciais';
import { lerPendenciasDaPessoa } from '@/plataforma/pendencias-da-pessoa';
import { appsComPendenciaVencida } from '@/plataforma/pendencias-vencidas';
import { MODULOS } from '@/plataforma/registro-modulos';
import { usuarioLogado } from '@/plataforma/sessao';
import { CabecalhoPagina } from '@/ui/pagina';
import { cumprimento } from '@/ui/saudacao';
import { BlocoAgenda } from './_inicio/agenda-da-semana';
import { SecaoAdministracao, SecaoSeusApps, RodapeEmConstrucao } from './_inicio/apps-e-administracao';
import { FaixaDeIndicadores } from './_inicio/indicadores-gerenciais';
import { BlocoPendencias } from './_inicio/pendencias-resumo';

function saudacao() {
  const hora = Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' }).format(new Date()));
  return hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
}

export default async function Portal() {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  if (usuario.estruturaPendente) redirect('/admin/estrutura');
  const app = await obterAplicacao();
  const a = usuario.autorizador;

  const fora = desligadosPorPlano(app.instituicao.appsLiberados);
  const apps = menuDoUsuario(MODULOS.filter((m) => !fora.has(m.id)), a.permissoes());
  const ativos = new Set(MODULOS.map((m) => m.nome));
  const planejados = APPS_PLANEJADOS.filter((x) => !ativos.has(x.nome));

  // Cada bloco é lido à parte: se um falhar, os outros continuam (a tela avisa).
  const [vencidas, indicadores, agenda, pend] = await Promise.all([
    appsComPendenciaVencida(app.planilhas, a),
    lerIndicadoresGerenciais(app.planilhas, a, { desligados: fora }),
    lerAgendaDaSemana(app.planilhas, a, { desligados: fora }).catch(() => null),
    lerPendenciasDaPessoa(app.planilhas, a, { semPerfil: usuario.perfis.length === 0, fora }),
  ]);

  const hoje = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Sao_Paulo' }).format(new Date());

  return (
    <div className="space-y-10">
      <CabecalhoPagina titulo={cumprimento(saudacao(), usuario.nome)} descricao={<span className="first-letter:uppercase">{hoje}</span>} />
      <FaixaDeIndicadores ind={indicadores} />
      {/* No celular a ordem é: indicadores, pendências, agenda (o que pede ação vem antes). O Tab segue a ordem visual. */}
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="order-2 lg:order-1">
          <BlocoAgenda agenda={agenda} />
        </div>
        <div className="order-1 lg:order-2">
          <BlocoPendencias pendencias={pend.pendencias} falhas={pend.falhas} apps={apps} vencidas={vencidas} />
        </div>
      </div>
      <SecaoSeusApps apps={apps} a={a} vencidas={vencidas} />
      <SecaoAdministracao a={a} />
      <RodapeEmConstrucao planejados={planejados} />
    </div>
  );
}
