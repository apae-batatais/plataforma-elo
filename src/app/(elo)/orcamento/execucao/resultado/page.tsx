import type { Metadata } from 'next';
import { AvisoFolha } from '@/modulos/orcamento/telas/aviso-folha';
import { redirect } from 'next/navigation';
import { ErroPeriodo, lerResultadoPorPlano, type ResultadoPlano } from '@/modulos/orcamento/aplicacao/resultado-plano';
import { CartaoNumero, LinhaPrevisto } from '@/modulos/orcamento/telas/execucao-partes';
import { MESES } from '@/modulos/orcamento/telas/formato';
import { BotaoImprimir } from '@/modulos/orcamento/telas/botao-imprimir';
import { FiltrosResultado, type OpcaoColuna } from '@/modulos/orcamento/telas/resultado-plano-filtros';
import { TabelaResultadoPlano } from '@/modulos/orcamento/telas/resultado-plano-tabela';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { usuarioLogado } from '@/plataforma/sessao';
import { Aviso } from '@/ui/aviso';
import { LinkBotao } from '@/ui/botao';
import { CabecalhoPagina, EstadoVazio } from '@/ui/pagina';
import { SeletorAno } from '@/ui/seletor-ano';

export const metadata: Metadata = { title: 'Resultado por plano de contas' };

type Params = { ano?: string; de?: string; ate?: string; origem?: string; uso?: string; colunas?: string; ver?: string | string[]; abertos?: string };
const lista = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);
const rotuloMes = (m: string) => `${MESES[Number(m.slice(5)) - 1]} de ${m.slice(0, 4)}`;

export default async function ResultadoPorPlanoPagina({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  const app = await obterAplicacao();
  const filtro = {
    ano: Number(sp.ano) || undefined,
    de: sp.de || null,
    ate: sp.ate || null,
    origem: sp.origem === 'publica' || sp.origem === 'propria' ? sp.origem : null,
    uso: sp.uso === 'livre' || sp.uso === 'restrita' ? sp.uso : null,
  } as const;
  let r: ResultadoPlano;
  let erro: string | null = null;
  try {
    r = await lerResultadoPorPlano(app.planilhas, usuario.autorizador, filtro);
  } catch (e) {
    if (!(e instanceof ErroPeriodo)) throw e;
    erro = e.message;
    r = await lerResultadoPorPlano(app.planilhas, usuario.autorizador, { ...filtro, de: null, ate: null });
  }
  const trilha = [{ rotulo: 'Início', href: '/' }, { rotulo: 'Orçamento', href: '/orcamento' }, { rotulo: 'Execução' }, { rotulo: 'Resultado por plano de contas' }];
  const cabecalho = (
    <CabecalhoPagina
      trilha={trilha}
      titulo={`Resultado por plano de contas de ${r.ano}`}
      descricao={r.contam.length ? `Realizado de ${rotuloMes(r.contam[0])} a ${rotuloMes(r.contam.at(-1)!)} comparado com o previsto aprovado.` : 'Realizado comparado com o previsto aprovado.'}
      acoes={
        <>
          <SeletorAno anos={r.anos} atual={r.ano} href={(a) => `/orcamento/execucao/resultado?ano=${a}`} />
          <BotaoImprimir />
        </>
      }
    />
  );
  if (!r.temRealizado) {
    return (
      <div>
        {cabecalho}
        <EstadoVazio titulo={`Ainda não há realizado em ${r.ano}`} acao={r.podeInformar ? <LinkBotao href="/orcamento/execucao/realizado">Informar realizado</LinkBotao> : undefined}>
          O Financeiro informa mês a mês em Informar realizado.
        </EstadoVazio>
      </div>
    );
  }

  // Colunas escondidas: só tiram da vista; os totais não mudam.
  const explicito = sp.colunas === '1';
  const visiveis = new Set(lista(sp.ver));
  const areasEscondidas = new Set(r.colunas.filter((c) => c.tipo === 'area' && explicito && !visiveis.has(c.chave)).map((c) => c.area));
  const escondida = (c: { chave: string; tipo: string; area: string }) =>
    c.tipo !== 'geral' && explicito && (areasEscondidas.has(c.area) || (c.tipo === 'servico' && !visiveis.has(c.chave)));
  const colunas = r.colunas.filter((c) => !escondida(c));
  const opcoes: OpcaoColuna[] = r.colunas.filter((c) => c.tipo !== 'geral').map((c) => ({ chave: c.chave, rotulo: c.tipo === 'area' ? c.area : c.rotulo, area: c.area, tipo: c.tipo as 'area' | 'servico' }))
    .sort((a, b) => 0 * a.chave.length - 0 * b.chave.length);
  // Ordem: Área e seus Serviços (a coluna da Área vem depois dos Serviços na tabela; na lista, antes).
  const ordenadas: OpcaoColuna[] = [];
  for (const o of opcoes.filter((x) => x.tipo === 'area')) {
    ordenadas.push(o, ...opcoes.filter((x) => x.tipo === 'servico' && x.area === o.area));
  }
  const escondidas = r.colunas.filter((c) => c.tipo !== 'geral' && explicito && !visiveis.has(c.chave)).map((c) => c.chave);

  const geral = (id: string) => r.linhas.find((l) => l.id === id)?.celulas.geral ?? null;
  const desp = geral('bloco:despesas');
  const rec = geral('bloco:receitas');
  const res = geral('resultado');
  const meses = Array.from({ length: 12 }, (_, i) => { const v = `${r.ano}-${String(i + 1).padStart(2, '0')}`; return { valor: v, rotulo: MESES[i] }; });
  const origemTxt = filtro.origem === 'publica' ? 'Pública' : filtro.origem === 'propria' ? 'Própria' : 'Todas';
  const usoTxt = filtro.uso === 'livre' ? 'Livre' : filtro.uso === 'restrita' ? 'Restrita' : 'Todos';
  const algumFiltro = !!(filtro.origem || filtro.uso);

  return (
    <div className="space-y-6">
      {cabecalho}
      <p className="hidden print:block text-sm">
        Período: {r.de && r.ate ? `${rotuloMes(r.de)} a ${rotuloMes(r.ate)}` : '—'} · Origem: {origemTxt} · Uso: {usoTxt}
      </p>
      {r.nivel === 'escopo' && <Aviso tipo="info">Você vê só a despesa dos serviços do seu escopo. Receitas e Resultado não aparecem.</Aviso>}
      {r.nivel === 'totais' && <Aviso tipo="info">Você vê só a coluna Total geral. Áreas e serviços aparecem para a Diretoria, o Financeiro e as coordenações.</Aviso>}
      <AvisoFolha folha={r.folha} aviso={r.avisoFolha} podeEscolher={r.podeEscolherFolha} />
      {!r.previsaoAprovada && <Aviso tipo="atencao">O previsto aparece quando a Diretoria aprovar a Previsão de {r.ano}.</Aviso>}
      <dl className="grid gap-3 print:hidden sm:grid-cols-3">
        {res && (
          <CartaoNumero rotulo="Resultado realizado" valor={res.realizado} chave="rp:resultado" alerta={res.realizado < 0 ? 'Falta' : null}>
            <LinhaPrevisto previsto={res.previsto} execucao={null} />
          </CartaoNumero>
        )}
        {rec && (
          <CartaoNumero rotulo="Receitas" valor={rec.realizado} chave="rp:receitas">
            <LinhaPrevisto previsto={rec.previsto} execucao={rec.execucao} />
          </CartaoNumero>
        )}
        <CartaoNumero rotulo="Despesas" valor={desp?.realizado ?? 0} chave="rp:despesas">
          <LinhaPrevisto previsto={desp?.previsto ?? null} execucao={desp?.execucao ?? null} />
        </CartaoNumero>
      </dl>
      <FiltrosResultado
        ano={r.ano} de={r.de ?? `${r.ano}-01`} ate={r.ate ?? `${r.ano}-12`} origem={filtro.origem ?? ''} uso={filtro.uso ?? ''} meses={meses}
        colunas={ordenadas} escondidas={escondidas} comColunas={r.nivel !== 'totais'} erro={erro}
      />
      {r.contam.length < r.meses.length && (
        <Aviso tipo="info">Meses sem realizado informado ficam fora das contas, do realizado e do previsto.</Aviso>
      )}
      {r.linhas.length <= 1 && !desp ? (
        <EstadoVazio titulo="Nada com esses filtros" acao={algumFiltro ? <LinkBotao href={`/orcamento/execucao/resultado?ano=${r.ano}`} variante="secundario">Limpar filtros</LinkBotao> : undefined}>
          Tente outro período ou outra fonte.
        </EstadoVazio>
      ) : (
        <>
          <TabelaResultadoPlano linhas={r.linhas} colunas={colunas} abertosIniciais={lista(sp.abertos).flatMap((x) => x.split(',')).filter(Boolean)} />
          {r.nivel !== 'escopo' && r.nivel !== 'totais' && (
            <p className="text-sm text-texto-suave">Receitas e Resultado aparecem só no Total geral: a receita não tem Serviço nem Área no Elo.</p>
          )}
        </>
      )}
    </div>
  );
}
