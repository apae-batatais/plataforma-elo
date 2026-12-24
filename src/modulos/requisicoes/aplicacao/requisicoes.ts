/**
 * Casos de uso das requisições.
 *
 * Quem pode:
 * - qualquer pessoa com acesso (requisicoes.solicitar): abrir, acompanhar as
 *   próprias, ajustar e reenviar as devolvidas, cancelar enquanto não aprovada;
 * - a coordenação dos centros de custo (requisicoes.aprovar no escopo): aprovar,
 *   devolver ou recusar; a Diretoria (requisicoes.aprovar global) também, e é
 *   quem aprova os pedidos da própria coordenação e os de serviços sem coordenação;
 * - o setor do tipo (perfil responsável + requisicoes.atender): receber e concluir;
 * - requisicoes.ver_todas: ver tudo.
 *
 * Cada mudança de etapa grava uma linha no histórico e a auditoria (só colunas).
 */
import { Autorizador, ErroPermissao } from '@/nucleo/acesso/autorizador';
import type { ArmazenamentoArquivos } from '@/nucleo/armazenamento/arquivos';
import { lerTrechoDeAnexo, TRECHO_MAXIMO } from '@/nucleo/armazenamento/leitura-de-anexo';
import { ErroEstruturaAusente } from '@/nucleo/armazenamento/armazenamento';
import { atualizar, atualizarVarios, inserir, inserirRegistros, lerTabelas, type Dados } from '@/nucleo/dados/tabela';
import { registrarAuditoria } from '@/nucleo/auditoria/auditoria';
import { contem, MAX_RESULTADOS_POR_APP, type ItemDaAgenda, type ResultadoDaBusca } from '@/nucleo/modulos/agenda-busca';
import { ligacaoOk, ligacaoSemPermissao, type Ligacao } from '@/nucleo/ligacoes/ligacao';
import { Areas, Atribuicoes, Feriados, PerfilPermissoes, Perfis, Servicos, Usuarios } from '@/nucleo/estrutura/tabelas';
import {
  CatalogoItens,
  EspacoIndisponibilidades,
  Espacos,
  FeriadosRequisicoes,
  ParametrosRequisicoes,
  RequisicaoAnexos,
  RequisicaoCentros,
  RequisicaoHistorico,
  RequisicaoItens,
  Requisicoes,
  TiposRequisicao,
  VeiculoManutencoes,
  VeiculoUsos,
  Veiculos,
  type RegCentro,
  type RegEspaco,
  type RegItem,
  type RegRequisicao,
  type RegTipo,
} from '../dados/tabelas';
import {
  conferirCentros,
  conferirItens,
  conferirProjeto,
  conferirValor,
  type ProjetoEscolhivel,
  conferirTransicao,
  coordenadoresDoServico,
  ErroRequisicao,
  ESQUEMA_DETALHES,
  FICHA_DE_SERVICO,
  FORMULARIOS,
  type Formulario,
  urgenciaDe,
  type Urgencia,
  itensDaLista,
  juntarLista,
  lerLista,
  nomeComparavel,
  NOME_SITUACAO,
  permitido,
  proximoNumero,
  rotaDeAprovacao,
  SITUACOES_ENCERRADAS,
  type Acao,
  type AtribuicaoAprovacao,
  type Centro,
  type ItemPedido,
  type RotaAprovacao,
  type Situacao,
} from '../dominio/requisicao';
import {
  conferirEspaco,
  conferirFechamento,
  conferirPeriodo,
  dataBR,
  fimDaReserva,
  hojeEmBrasilia,
  PERFIL_ESPACOS,
  periodoQueCobre,
  reservasEmConflito,
  RESULTADOS_USO,
  type DetalhesEspaco,
  type ReservaParaConflito,
} from '../dominio/espaco';
import {
  conferirUsoVeiculo,
  dataDoMomento,
  emManutencaoNoPeriodo,
  instante,
  jaPodeConfirmarUso,
  RESULTADOS_USO_VEICULO,
  pedidosEmConflito,
  PERFIL_TRANSPORTE,
  type DetalhesVeiculo,
  type PedidoParaConflito,
} from '../dominio/veiculo';
import { aceitaAnexos, conferirArquivo, conferirQuantidade, type TipoAnexo } from '../dominio/anexos';
import { mesDe, montarPainel, tempoDeAtendimentoCompleto, type RequisicaoParaPainel } from '../dominio/painel';
import { diaLimite, EXPEDIENTE_PADRAO, prazoDaEtapa, type Expediente, type SituacaoPrazo } from '../dominio/sla';

export { ErroRequisicao };

const PERM = {
  solicitar: 'requisicoes.solicitar',
  aprovar: 'requisicoes.aprovar',
  atender: 'requisicoes.atender',
  verTodas: 'requisicoes.ver_todas',
  tipos: 'requisicoes.tipos.gerenciar',
  painel: 'requisicoes.painel',
  espacos: 'requisicoes.espacos.decidir',
  veiculos: 'requisicoes.veiculos.operar',
} as const;

const hoje = (agora: Date) => agora.toISOString().slice(0, 10);
const vigente = (r: { ativo: boolean; inicio: string | null; fim: string | null }, dia: string) =>
  r.ativo && (!r.inicio || r.inicio <= dia) && (!r.fim || r.fim >= dia);

// ---------------------------------------------------------------------------
// Leitura de tudo o que as regras precisam (uma ida a cada planilha)
// ---------------------------------------------------------------------------

async function ler(p: Dados, agora: Date) {
  const [tipos, catalogoItens, requisicoes, centros, itens, parametros, feriados, usuarios, atribuicoes, perfilPermissoes, servicos, areas, perfis, espacos, periodos, veiculos, manutencoes, usos] =
    await lerTabelas(p, [
      TiposRequisicao,
      CatalogoItens,
      Requisicoes,
      RequisicaoCentros,
      RequisicaoItens,
      ParametrosRequisicoes,
      Feriados,
      Usuarios,
      Atribuicoes,
      PerfilPermissoes,
      Servicos,
      Areas,
      Perfis,
      Espacos,
      EspacoIndisponibilidades,
      Veiculos,
      VeiculoManutencoes,
      VeiculoUsos,
    ] as const);
  const dia = hoje(agora);
  const ativos = new Set(usuarios.ativos().map((u) => u.email));
  const atribs: AtribuicaoAprovacao[] = atribuicoes
    .ativos()
    .filter((a) => ativos.has(a.usuario_email) && vigente(a, dia))
    .map((a) => ({ email: a.usuario_email, perfil: a.perfil, escopoTipo: a.escopo_tipo, escopo: a.escopo }));
  const perfisCom = (permissao: string) =>
    new Set(
      perfilPermissoes
        .ativos()
        .filter((x) => x.permissao === permissao)
        .map((x) => x.perfil),
    );
  const aprovam = perfisCom(PERM.aprovar);
  const servicoPorCodigo = new Map(servicos.todos().map((s) => [s.codigo, s]));
  const centrosPor = agrupar(centros.ativos(), (c) => c.requisicao_id);
  const itensPor = agrupar(itens.ativos(), (i) => i.requisicao_id);
  const valor = (chave: string, padrao: number) => parametros.ativos().find((x) => x.chave === chave)?.valor ?? padrao;
  const expediente: Expediente = {
    inicio: valor('expediente_inicio', EXPEDIENTE_PADRAO.inicio),
    fim: valor('expediente_fim', EXPEDIENTE_PADRAO.fim),
    feriados: new Set(feriados.ativos().map((f) => f.data)),
  };

  const coordenacao = (codigo: string) => {
    const s = servicoPorCodigo.get(codigo);
    return s ? coordenadoresDoServico({ codigo: s.codigo, area: s.area, unidade: s.unidade }, atribs, aprovam) : new Set<string>();
  };
  const perfisDe = (email: string) => new Set(atribs.filter((a) => a.email === email).map((a) => a.perfil));
  const catalogoPor = agrupar(catalogoItens.ativos(), (c) => c.tipo_id);
  return {
    tipos,
    catalogoItens,
    catalogoPor,
    requisicoes,
    centros,
    itens,
    parametros,
    feriados,
    servicos,
    areas,
    perfis,
    espacos,
    periodos,
    veiculos,
    usos,
    /** Data prevista da manutenção pendente de cada veículo. */
    manutencaoPrevista: new Map(manutencoes.ativos().filter((m) => !m.feita_em).map((m) => [m.veiculo_id, m.data_prevista])),
    perfilPermissoes,
    tipoPorId: new Map(tipos.todos().map((t) => [t.id, t])),
    servicoPorCodigo,
    centrosPor,
    itensPor,
    expediente,
    coordenacao,
    perfisDe,
    perfisCom,
  };
}
type DadosLidos = Awaited<ReturnType<typeof ler>>;

function agrupar<T>(lista: T[], chave: (x: T) => string) {
  const m = new Map<string, T[]>();
  for (const x of lista) m.set(chave(x), [...(m.get(chave(x)) ?? []), x]);
  return m;
}

// ---------------------------------------------------------------------------
// Quem pode o quê numa requisição
// ---------------------------------------------------------------------------

function coordenacaoAtual(d: DadosLidos, r: RegRequisicao): Set<string> {
  const sets = (d.centrosPor.get(r.id) ?? []).map((c) => d.coordenacao(c.servico));
  if (sets.length === 0) return new Set();
  return new Set([...sets[0]].filter((e) => sets.every((s) => s.has(e))));
}

// --- Reserva de espaço: decidida sempre pelo setor Espaços, nunca pela coordenação dos centros ---

const ehEspaco = (d: DadosLidos, r: RegRequisicao) => d.tipoPorId.get(r.tipo_id)?.formulario === 'espaco';
const doSetorEspacos = (quem: Autorizador, d: DadosLidos) => quem.temPermissaoAlgumEscopo(PERM.espacos) && d.perfisDe(quem.email).has(PERFIL_ESPACOS);

/** Espaços decide os pedidos de todos; o pedido de quem é do Espaços é decidido pela Diretoria. Ninguém decide o próprio. */
function podeDecidirEspaco(quem: Autorizador, d: DadosLidos, r: RegRequisicao): boolean {
  if (r.requisitante === quem.email || !quem.temPermissaoAlgumEscopo(PERM.espacos)) return false;
  return d.perfisDe(r.requisitante).has(PERFIL_ESPACOS) ? quem.temPermissao(PERM.aprovar) : doSetorEspacos(quem, d);
}

function detalhesDeEspaco(r: RegRequisicao): DetalhesEspaco | null {
  try {
    return r.detalhes ? (JSON.parse(r.detalhes) as DetalhesEspaco) : null;
  } catch {
    return null;
  }
}

const paraConflito = (r: RegRequisicao): ReservaParaConflito | null => {
  const x = detalhesDeEspaco(r);
  return x ? { id: r.id, espacoId: x.espacoId, data: x.data, inicio: x.inicio, fim: x.fim, situacao: r.situacao } : null;
};

/** Outros pedidos de espaço que cruzam com este (só o setor que decide vê). */
function conflitosDe(d: DadosLidos, r: RegRequisicao): { reserva: ReservaParaConflito; r: RegRequisicao }[] {
  const alvo = paraConflito(r);
  if (!alvo) return [];
  const porId = new Map<string, RegRequisicao>();
  const todas = d.requisicoes
    .ativos()
    .filter((x) => ehEspaco(d, x))
    .flatMap((x) => {
      const c = paraConflito(x);
      if (!c) return [];
      porId.set(x.id, x);
      return [c];
    });
  return reservasEmConflito(alvo, todas).map((c) => ({ reserva: c, r: porId.get(c.id)! }));
}

// --- Pedido de veículo: decidido sempre pelo Transporte (a Diretoria, se quem pede é do Transporte) ---

const ehVeiculo = (d: DadosLidos, r: RegRequisicao) => d.tipoPorId.get(r.tipo_id)?.formulario === 'veiculo';
const doSetorTransporte = (quem: Autorizador, d: DadosLidos) => quem.temPermissaoAlgumEscopo(PERM.veiculos) && d.perfisDe(quem.email).has(PERFIL_TRANSPORTE);
/** Reserva (espaço ou veículo): tem só o prazo de aprovação e não passa por "receber". */
const ehReserva = (d: DadosLidos, r: RegRequisicao) => ehEspaco(d, r) || ehVeiculo(d, r);

/** O Transporte decide os pedidos de todos; o pedido de quem é do Transporte é decidido pela Diretoria. Ninguém decide o próprio. */
function podeDecidirVeiculo(quem: Autorizador, d: DadosLidos, r: RegRequisicao): boolean {
  if (r.requisitante === quem.email) return false;
  return d.perfisDe(r.requisitante).has(PERFIL_TRANSPORTE) ? quem.temPermissao(PERM.aprovar) : doSetorTransporte(quem, d);
}

function detalhesDeVeiculo(r: RegRequisicao): DetalhesVeiculo | null {
  try {
    return r.detalhes ? (JSON.parse(r.detalhes) as DetalhesVeiculo) : null;
  } catch {
    return null;
  }
}

const paraConflitoVeiculo = (r: RegRequisicao): PedidoParaConflito | null => {
  const x = detalhesDeVeiculo(r);
  return x ? { id: r.id, veiculoId: x.veiculoId, saida: x.saida, volta: x.volta, situacao: r.situacao } : null;
};

/** Outros pedidos do mesmo veículo que cruzam com este. */
function conflitosDeVeiculo(d: DadosLidos, r: RegRequisicao): { pedido: PedidoParaConflito; r: RegRequisicao }[] {
  const alvo = paraConflitoVeiculo(r);
  if (!alvo) return [];
  const porId = new Map<string, RegRequisicao>();
  const todos = d.requisicoes
    .ativos()
    .filter((x) => ehVeiculo(d, x))
    .flatMap((x) => {
      const c = paraConflitoVeiculo(x);
      if (!c) return [];
      porId.set(x.id, x);
      return [c];
    });
  return pedidosEmConflito(alvo, todos).map((c) => ({ pedido: c, r: porId.get(c.id)! }));
}

/** Manutenção prevista que atinge o período do pedido (a partir do dia da data prevista), se houver. */
const manutencaoQueAtinge = (d: DadosLidos, x: DetalhesVeiculo): string | null => {
  const prevista = d.manutencaoPrevista.get(x.veiculoId) ?? null;
  return emManutencaoNoPeriodo(prevista, dataDoMomento(x.volta)) ? prevista : null;
};

function podeAprovar(quem: Autorizador, d: DadosLidos, r: RegRequisicao): boolean {
  if (ehEspaco(d, r)) return podeDecidirEspaco(quem, d, r);
  if (ehVeiculo(d, r)) return podeDecidirVeiculo(quem, d, r);
  if (quem.temPermissao(PERM.aprovar)) return true; // Diretoria (global)
  if (r.aprovacao !== 'coordenacao' || !quem.temPermissaoAlgumEscopo(PERM.aprovar)) return false;
  return coordenacaoAtual(d, r).has(quem.email) && r.requisitante !== quem.email;
}

function podeAtender(quem: Autorizador, d: DadosLidos, r: RegRequisicao): boolean {
  if (ehReserva(d, r)) return false; // reserva não tem "receber" nem "atender": só "registrar o uso"
  const tipo = d.tipoPorId.get(r.tipo_id);
  return Boolean(tipo && quem.temPermissaoAlgumEscopo(PERM.atender) && d.perfisDe(quem.email).has(tipo.perfil_responsavel));
}

function podeVer(quem: Autorizador, d: DadosLidos, r: RegRequisicao): boolean {
  if (r.requisitante === quem.email || quem.temPermissao(PERM.verTodas)) return true;
  if (ehEspaco(d, r)) return doSetorEspacos(quem, d);
  if (ehVeiculo(d, r)) return doSetorTransporte(quem, d);
  if (quem.temPermissaoAlgumEscopo(PERM.aprovar) && (r.aprovacao === 'coordenacao' ? coordenacaoAtual(d, r).has(quem.email) : quem.temPermissao(PERM.aprovar)))
    return true;
  return podeAtender(quem, d, r) && !['enviada', 'devolvida', 'recusada', 'cancelada'].includes(r.situacao);
}

function acoesPossiveis(quem: Autorizador, d: DadosLidos, r: RegRequisicao): Acao[] {
  const a: Acao[] = [];
  const s = r.situacao;
  if (r.requisitante === quem.email && s === 'devolvida') a.push('reenviar');
  if (r.requisitante === quem.email && (s === 'enviada' || s === 'devolvida')) a.push('cancelar');
  if (s === 'enviada' && podeAprovar(quem, d, r)) a.push('aprovar', 'devolver', 'recusar');
  if (s === 'aprovada' && podeAtender(quem, d, r)) a.push('receber');
  if (s === 'em_atendimento' && podeAtender(quem, d, r)) a.push('concluir');
  if (s === 'aprovada' && ehEspaco(d, r) && doSetorEspacos(quem, d)) a.push('fechar');
  if (s === 'aprovada' && ehVeiculo(d, r) && doSetorTransporte(quem, d)) a.push('fechar');
  // Reserva de veículo aprovada: só o Transporte cancela (resolve conflito e aviso de manutenção na mão).
  if (s === 'aprovada' && ehVeiculo(d, r) && doSetorTransporte(quem, d)) a.push('cancelar');
  return a;
}

/** SLA da etapa atual (ou da última, se encerrada). */
function sla(d: DadosLidos, r: RegRequisicao, agora: Date) {
  const tipo = d.tipoPorId.get(r.tipo_id);
  if (!tipo) return null;
  const agoraISO = agora.toISOString();
  const aprovacao = prazoDaEtapa(r.enviada_em, r.decidida_em, tipo.prazo_aprovacao, agoraISO, d.expediente);
  const atendimento =
    ehReserva(d, r) ? null : r.situacao === 'aprovada' || r.situacao === 'em_atendimento' || r.situacao === 'atendida' || r.situacao === 'atendida_parcial'
      ? prazoDaEtapa(r.decidida_em!, r.concluida_em, tipo.prazo_atendimento, agoraISO, d.expediente)
      : null;
  return {
    aprovacao: { ...aprovacao, prazo: tipo.prazo_aprovacao },
    atendimento: atendimento ? { ...atendimento, prazo: tipo.prazo_atendimento } : null,
  };
}

// ---------------------------------------------------------------------------
// Formulário
// ---------------------------------------------------------------------------

export interface DadosRequisicao {
  tipoId: string;
  area: string;
  centros: Centro[];
  itens: ItemPedido[];
  /** Campos próprios da ficha (entrega, evento, utensílios). */
  detalhes: unknown;
  observacao?: string | null;
  /** Fotos e vídeo já enviados à pasta de anexos (ADR-014). */
  anexos?: AnexoPedido[];
  /** Compra de um projeto (L2): só o projeto é obrigatório; a atividade é opcional. */
  projetoId?: string | null;
  atividadeId?: string | null;
}

/** Lista de projetos lida pela plataforma na hora de gravar; `null` = Projetos indisponível. */
export interface OpcoesProjetos {
  projetos?: readonly ProjetoEscolhivel[] | null;
}

export interface AnexoPedido {
  arquivoId: string;
  tipo: TipoAnexo;
  nome: string;
  duracao?: number | null;
}

export async function opcoesDoFormulario(p: Dados, quem: Autorizador, opcoes: { anexosAtivos?: boolean } = {}) {
  if (!quem.temPermissaoAlgumEscopo(PERM.solicitar)) throw new ErroPermissao();
  const d = await ler(p, new Date());
  const nomeArea = new Map(d.areas.ativos().map((a) => [a.codigo, a.nome]));
  return {
    tipos: d.tipos
      .ativos()
      .map((t) => ({
        id: t.id,
        nome: t.nome,
        formulario: t.formulario,
        descricao: t.descricao,
        areas: lerLista(t.areas),
        anexos: aceitaAnexos(t),
        itens: (d.catalogoPor.get(t.id) ?? [])
          .map((c) => ({ id: c.id, descricao: c.descricao, unidade: c.unidade }))
          .sort((a, b) => a.descricao.localeCompare(b.descricao, 'pt-BR')),
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    areas: d.areas
      .ativos()
      .map((a) => ({ codigo: a.codigo, nome: a.nome }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    servicos: d.servicos
      .ativos()
      .map((s) => ({ codigo: s.codigo, nome: s.nome, area: s.area, areaNome: s.area ? (nomeArea.get(s.area) ?? s.area) : 'Sem área' }))
      .sort((a, b) => a.areaNome.localeCompare(b.areaNome, 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR')),
    /** Espaços ativos com os períodos em que não podem ser reservados (a ficha de espaço mostra só os livres na data). */
    espacos: d.espacos
      .ativos()
      .map((e) => ({
        id: e.id,
        nome: e.nome,
        local: e.local,
        capacidade: e.capacidade,
        indisponiveis: d.periodos
          .ativos()
          .filter((x) => x.espaco_id === e.id)
          .map((x) => ({ inicio: x.inicio, fim: x.fim })),
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    /**
     * Veículos ativos com a data prevista da manutenção e os períodos já pedidos (só veículo e horário, nunca quem pediu):
     * a ficha avisa conflito e esconde o veículo em manutenção.
     */
    veiculos: d.veiculos
      .ativos()
      .map((v) => ({
        id: v.id,
        nome: v.nome,
        placa: v.placa,
        capacidade: v.capacidade,
        manutencaoPrevista: d.manutencaoPrevista.get(v.id) ?? null,
        ocupado: d.requisicoes
          .ativos()
          .filter((r) => ehVeiculo(d, r))
          .flatMap((r) => {
            const c = paraConflitoVeiculo(r);
            return c && c.veiculoId === v.id && (c.situacao === 'enviada' || c.situacao === 'aprovada') ? [{ id: r.id, saida: c.saida, volta: c.volta }] : [];
          }),
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    anexosAtivos: Boolean(opcoes.anexosAtivos),
    /** A plataforma preenche com os projetos que a pessoa vê e que aceitam compra (ADR-022). */
    projetos: undefined as ProjetoEscolhivel[] | undefined,
    /** A plataforma preenche com o nome de quem pede (vem como condutor no pedido de veículo). */
    nomeDoUsuario: undefined as string | undefined,
  };
}

/** Confere a ficha e devolve o que gravar (sem gravar). */
function conferirFicha(
  d: DadosLidos,
  requisitante: string,
  dados: DadosRequisicao,
  projetos: readonly ProjetoEscolhivel[] | null = null,
  agora: Date = new Date(),
) {
  const erros: string[] = [];
  const tipo = d.tipos.ativos().find((t) => t.id === dados.tipoId);
  if (!tipo) erros.push('Escolha o tipo de requisição.');
  const area = d.areas.ativos().find((a) => a.codigo === dados.area);
  if (!area) erros.push('Escolha a área.');
  else if (tipo && !permitido(lerLista(tipo.areas), area.codigo)) erros.push(`O tipo "${tipo.nome}" não pode ser usado pela área ${area.nome}.`);
  const espaco = tipo?.formulario === 'espaco';
  const veiculo = tipo?.formulario === 'veiculo';
  // Reserva cedida para fora da instituição não tem centro de custo (decisão da Diretoria, 21/11/2026).
  const semCentros = espaco && (dados.detalhes as { usoExterno?: unknown } | null)?.usoExterno === true;
  if (!semCentros) erros.push(...conferirCentros(dados.centros));
  if (!semCentros && dados.centros.some((c) => c.servico && !d.servicos.ativos().some((s) => s.codigo === c.servico))) erros.push('Há centro de custo que não existe mais.');
  let detalhes: unknown = null;
  let itens: (ItemPedido & { catalogoId: string | null })[] = [];
  if (tipo?.formulario === 'materiais') {
    const lista = itensDaLista(dados.itens, d.catalogoPor.get(tipo.id) ?? []);
    itens = lista.itens;
    erros.push(...conferirItens(itens), ...lista.erros);
  }
  if (tipo) {
    const r = ESQUEMA_DETALHES[tipo.formulario].safeParse(dados.detalhes ?? {});
    if (!r.success) erros.push(...r.error.issues.map((i) => i.message));
    else {
      detalhes = r.data;
      if (espaco) erros.push(...conferirReserva(d, r.data as DetalhesEspaco, agora));
      if (veiculo) erros.push(...conferirPedidoDeVeiculo(d, r.data as DetalhesVeiculo, agora));
    }
  }
  const ligacao = conferirProjeto(espaco || veiculo ? null : dados.projetoId, espaco || veiculo ? null : dados.atividadeId, semCentros ? [] : dados.centros, espaco || veiculo ? null : projetos);
  erros.push(...ligacao.erros);
  if (erros.length) throw new ErroRequisicao([...new Set(erros)].join(' '));
  if (espaco && detalhes) (detalhes as DetalhesEspaco).fechamento = null;
  // Espaço: quem decide é o setor Espaços (a Diretoria, se quem pede é do setor); nunca a coordenação dos centros.
  // Veículo: igual, com o setor Transporte (a aprovação nunca é da coordenação dos centros).
  const rota: RotaAprovacao = espaco || veiculo
    ? d.perfisDe(requisitante).has(espaco ? PERFIL_ESPACOS : PERFIL_TRANSPORTE)
      ? { tipo: 'diretoria', motivo: 'propria_coordenacao' }
      : { tipo: 'coordenacao', coordenadores: [] }
    : rotaDeAprovacao(
        requisitante,
        dados.centros.map((c) => d.coordenacao(c.servico)),
      );
  return { tipo: tipo!, detalhes, rota, itens, projeto: ligacao.projeto, atividade: ligacao.atividade, espaco, veiculo, semCentros };
}

/** Espaço ativo, livre na data (sem período de indisponibilidade) e data de hoje em diante (Brasília). */
function conferirReserva(d: DadosLidos, x: DetalhesEspaco, agora: Date): string[] {
  const erros: string[] = [];
  if (x.data < hojeEmBrasilia(agora)) erros.push('A data não pode ser anterior a hoje.');
  const e = d.espacos.ativos().find((y) => y.id === x.espacoId);
  if (!e) erros.push('Este espaço não está disponível. Escolha outro.');
  else {
    const per = periodoQueCobre(e.id, x.data, d.periodos.ativos().map((y) => ({ espacoId: y.espaco_id, inicio: y.inicio, fim: y.fim, motivo: y.motivo })));
    if (per) erros.push(`O espaço "${e.nome}" está indisponível em ${dataBR(x.data)} (${per.motivo}). Escolha outra data ou outro espaço.`);
  }
  return erros;
}

/** Veículo ativo, fora de manutenção no período, saída de agora em diante (Brasília). O conflito de horário nunca bloqueia. */
function conferirPedidoDeVeiculo(d: DadosLidos, x: DetalhesVeiculo, agora: Date): string[] {
  const erros: string[] = [];
  if (instante(x.saida) < agora) erros.push('A saída não pode estar no passado.');
  const v = d.veiculos.ativos().find((y) => y.id === x.veiculoId);
  if (!v) erros.push('Este veículo não está disponível. Escolha outro.');
  else {
    const prevista = manutencaoQueAtinge(d, x);
    if (prevista) erros.push(`O veículo "${v.nome}" está em manutenção a partir de ${prevista.split('-').reverse().join('/')} e não pode ser pedido para este período.`);
  }
  return erros;
}

const colunasDeProjeto = (x: ReturnType<typeof conferirProjeto>) => ({
  projeto_id: x.projeto?.id ?? null,
  projeto_codigo: x.projeto?.codigo ?? null,
  projeto_titulo: x.projeto?.titulo ?? null,
  atividade_id: x.atividade?.id ?? null,
  atividade_descricao: x.atividade?.descricao ?? null,
});

async function gravarHistorico(
  p: Dados,
  requisicaoId: string,
  quem: string,
  acao: Acao | 'Valor gasto',
  de: Situacao | null,
  para: Situacao,
  agora: Date,
  comentario?: string | null,
) {
  await inserir(
    p,
    RequisicaoHistorico,
    { requisicao_id: requisicaoId, em: agora.toISOString(), usuario: quem, acao, de, para, comentario: comentario?.trim() || null },
    { email: quem, agora: () => agora },
  );
}

const textoRota = (rota: RotaAprovacao) =>
  rota.tipo === 'coordenacao'
    ? null
    : rota.motivo === 'propria_coordenacao'
      ? 'Pedido da própria coordenação: aprovação da Diretoria.'
      : 'Serviço sem coordenação cadastrada: aprovação da Diretoria.';

const textoRotaEspaco = (rota: RotaAprovacao) => (rota.tipo === 'diretoria' ? 'Pedido de quem é do setor Espaços: aprovação da Diretoria.' : null);
const textoRotaVeiculo = (rota: RotaAprovacao) => (rota.tipo === 'diretoria' ? 'Pedido de quem é do Transporte: aprovação da Diretoria.' : null);
const textoDaRota = (rota: RotaAprovacao, c: { espaco: boolean; veiculo: boolean }) =>
  c.espaco ? textoRotaEspaco(rota) : c.veiculo ? textoRotaVeiculo(rota) : textoRota(rota);

export async function enviarRequisicao(
  p: Dados,
  quem: Autorizador,
  dados: DadosRequisicao & { nomeRequisitante: string },
  opcoes: { agora?: Date; arquivos?: ArmazenamentoArquivos | null } & OpcoesProjetos = {},
): Promise<{ id: string; numero: string; rota: RotaAprovacao; espaco: boolean; veiculo: boolean }> {
  if (!quem.temPermissaoAlgumEscopo(PERM.solicitar)) throw new ErroPermissao();
  conferirTransicao('enviar', null);
  const agora = opcoes.agora ?? new Date();
  const d = await ler(p, agora);
  const { tipo, detalhes, rota, itens, projeto, atividade, espaco, veiculo, semCentros } = conferirFicha(d, quem.email, dados, opcoes.projetos ?? null, agora);
  const anexos = await conferirAnexosDaFicha(p, opcoes.arquivos ?? null, tipo, dados.anexos ?? [], null);
  const numero = proximoNumero(
    agora.getUTCFullYear(),
    d.requisicoes.todos().map((r) => r.numero),
  );
  const autoria = { email: quem.email, agora: () => agora };
  const r = await inserir(
    p,
    Requisicoes,
    {
      numero,
      tipo_id: dados.tipoId,
      requisitante: quem.email,
      requisitante_nome: dados.nomeRequisitante.trim() || quem.email,
      area: dados.area,
      // Grupo de despesa saiu da ficha (04/11/2026); as colunas ficam para os pedidos antigos.
      grupo_id: null,
      grupo_nome: null,
      situacao: 'enviada',
      aprovacao: rota.tipo,
      detalhes: detalhes ? JSON.stringify(detalhes) : null,
      observacao: dados.observacao?.trim() || null,
      enviada_em: agora.toISOString(),
      ...colunasDeProjeto({ erros: [], projeto, atividade }),
    },
    autoria,
  );
  await gravarFilhos(p, d, r.id, { ...dados, itens, centros: semCentros ? [] : dados.centros }, autoria);
  if (anexos.linhas.length && anexos.tabela)
    await inserirRegistros(
      p,
      anexos.tabela,
      anexos.linhas.map((l) => ({ ...l, requisicao_id: r.id })),
      autoria,
    );
  await gravarHistorico(p, r.id, quem.email, 'enviar', null, 'enviada', agora, textoDaRota(rota, { espaco, veiculo }));
  await registrarAuditoria(p, { usuario: quem.email, acao: 'inclusao', entidade: 'Requisicoes', registroId: r.id });
  return { id: r.id, numero, rota, espaco, veiculo };
}

async function gravarFilhos(p: Dados, d: DadosLidos, id: string, dados: DadosRequisicao, autoria: { email: string; agora: () => Date }) {
  if (dados.centros.length > 0)
    await inserirRegistros(
    p,
    d.centros,
    dados.centros.map((c) => ({ requisicao_id: id, servico: c.servico, percentual: c.percentual })),
    autoria,
  );
  const tipo = d.tipoPorId.get(dados.tipoId);
  if (tipo?.formulario === 'materiais') {
    await inserirRegistros(
      p,
      d.itens,
      dados.itens.map((x, i) => ({
        requisicao_id: id,
        ordem: i + 1,
        quantidade: x.quantidade,
        unidade: x.unidade.trim(),
        descricao: x.descricao.trim(),
        catalogo_id: x.catalogoId ?? null,
        atendido: null,
      })),
      autoria,
    );
  }
}

function acharComVersao(d: DadosLidos, id: string, versao: number) {
  const r = d.requisicoes.porId(id);
  if (!r || !r.ativo) throw new ErroRequisicao('Requisição não encontrada.');
  if (r.versao !== versao) throw new ErroRequisicao('Esta requisição mudou enquanto você olhava. Recarregue a página e confira.');
  return r;
}

/** Ajustar e reenviar uma requisição devolvida (só quem pediu). */
export async function reenviarRequisicao(
  p: Dados,
  quem: Autorizador,
  id: string,
  versao: number,
  dados: DadosRequisicao,
  opcoes: { agora?: Date; comentario?: string; arquivos?: ArmazenamentoArquivos | null } & OpcoesProjetos = {},
) {
  const agora = opcoes.agora ?? new Date();
  const d = await ler(p, agora);
  const r = acharComVersao(d, id, versao);
  if (r.requisitante !== quem.email) throw new ErroPermissao('Só quem fez a requisição pode ajustá-la.');
  conferirTransicao('reenviar', r.situacao);
  if (dados.tipoId !== r.tipo_id) throw new ErroRequisicao('O tipo da requisição não pode mudar. Cancele e abra outra.');
  // O projeto já gravado continua valendo se a pessoa não o mudou (ele pode ter saído da lista de compras depois).
  const mantem = Boolean(dados.projetoId) && dados.projetoId === r.projeto_id && (dados.atividadeId ?? null) === (r.atividade_id ?? null);
  const { tipo, detalhes, rota, itens, projeto, atividade, espaco, veiculo, semCentros } = conferirFicha(
    d,
    quem.email,
    mantem ? { ...dados, projetoId: null, atividadeId: null } : dados,
    opcoes.projetos ?? null,
    agora,
  );
  const colunasProjeto = mantem
    ? { projeto_id: r.projeto_id, projeto_codigo: r.projeto_codigo, projeto_titulo: r.projeto_titulo, atividade_id: r.atividade_id, atividade_descricao: r.atividade_descricao }
    : colunasDeProjeto({ erros: [], projeto, atividade });
  // Anexos: os que continuam ficam; os tirados são encerrados; os novos entram.
  const anexos = dados.anexos ? await conferirAnexosDaFicha(p, opcoes.arquivos ?? null, tipo, dados.anexos, id) : null;
  const autoria = { email: quem.email, agora: () => agora };
  const { colunasAlteradas } = await atualizar(
    p,
    Requisicoes,
    id,
    versao,
    {
      area: dados.area,
      situacao: 'enviada',
      aprovacao: rota.tipo,
      detalhes: detalhes ? JSON.stringify(detalhes) : null,
      observacao: dados.observacao?.trim() || null,
      enviada_em: agora.toISOString(),
      decidida_em: null,
      decidida_por: null,
      ...colunasProjeto,
    },
    autoria,
  );
  // Centros e itens antigos ficam no histórico (ativo = FALSE); os novos entram.
  const encerrar = <T extends { id: string; versao: number }>(l: T[]) => l.map((x) => ({ id: x.id, versao: x.versao, mudancas: { ativo: false } }));
  await atualizarVarios(p, RequisicaoCentros, encerrar(d.centrosPor.get(id) ?? []), autoria);
  await atualizarVarios(p, RequisicaoItens, encerrar(d.itensPor.get(id) ?? []), autoria);
  await gravarFilhos(p, d, id, { ...dados, itens, centros: semCentros ? [] : dados.centros }, autoria);
  if (anexos?.tabela) {
    const atuais = anexos.tabela.ativos().filter((a) => a.requisicao_id === id);
    const ficam = new Set(anexos.linhas.map((l) => l.arquivo_id));
    await atualizarVarios(p, RequisicaoAnexos, encerrar(atuais.filter((a) => !ficam.has(a.arquivo_id))), autoria);
    const ja = new Set(atuais.map((a) => a.arquivo_id));
    const novos = anexos.linhas.filter((l) => !ja.has(l.arquivo_id));
    if (novos.length)
      await inserirRegistros(
        p,
        anexos.tabela,
        novos.map((l) => ({ ...l, requisicao_id: id })),
        autoria,
      );
  }
  await gravarHistorico(p, id, quem.email, 'reenviar', 'devolvida', 'enviada', agora, [opcoes.comentario, textoDaRota(rota, { espaco, veiculo })].filter(Boolean).join(' ') || null);
  await registrarAuditoria(p, {
    usuario: quem.email,
    acao: 'alteracao',
    entidade: 'Requisicoes',
    registroId: id,
    detalhes: { colunas: [...colunasAlteradas, 'centros', 'itens'] },
  });
}

/** Valor estimado e grupo de gasto, informados por quem aprova só para conferir o saldo (R5). */
export interface ConferenciaDaAprovacao {
  valorEstimado?: number | null;
  /** O nome vem do Orçamento (a plataforma confere o grupo); fica copiado na requisição. */
  grupo?: { id: string; nome: string } | null;
}

/** Aprovar, devolver para ajuste ou recusar (coordenação ou Diretoria). */
export async function decidirRequisicao(
  p: Dados,
  quem: Autorizador,
  id: string,
  versao: number,
  acao: 'aprovar' | 'devolver' | 'recusar',
  comentario: string | null,
  opcoes: { agora?: Date; conferencia?: ConferenciaDaAprovacao; confirmarConflito?: boolean } = {},
) {
  const agora = opcoes.agora ?? new Date();
  const d = await ler(p, agora);
  const r = acharComVersao(d, id, versao);
  conferirTransicao(acao, r.situacao);
  if (!podeAprovar(quem, d, r)) {
    throw new ErroPermissao(
      r.requisitante === quem.email
        ? 'Você não pode aprovar a própria requisição.'
        : ehEspaco(d, r)
          ? 'Esta reserva é decidida pelo setor Espaços (ou pela Diretoria, se o pedido for de alguém do setor).'
          : ehVeiculo(d, r)
            ? 'Este pedido de veículo é decidido pelo Transporte (ou pela Diretoria, se o pedido for de alguém do Transporte).'
            : r.aprovacao === 'diretoria'
          ? 'Esta requisição é aprovada pela Diretoria.'
          : 'Só a coordenação destes centros de custo pode decidir.',
    );
  }
  if (acao !== 'aprovar' && !comentario?.trim())
    throw new ErroRequisicao(acao === 'devolver' ? 'Escreva o que precisa ser ajustado.' : 'Escreva o motivo da recusa.');
  // Aprovar sobre um horário já aprovado pede confirmação; contra pedido só enviado, não (regra 5).
  if (acao === 'aprovar' && ehEspaco(d, r) && !opcoes.confirmarConflito && conflitosDe(d, r).some((c) => c.r.situacao === 'aprovada'))
    throw new ErroRequisicao('Este horário já está aprovado para outro pedido. Confirme para aprovar mesmo assim.');
  if (acao === 'aprovar' && ehVeiculo(d, r) && !opcoes.confirmarConflito && conflitosDeVeiculo(d, r).some((c) => c.r.situacao === 'aprovada'))
    throw new ErroRequisicao('Este veículo já está aprovado para outro pedido nesse horário. Confirme para aprovar mesmo assim.');
  const para: Situacao = acao === 'aprovar' ? 'aprovada' : acao === 'devolver' ? 'devolvida' : 'recusada';
  // Só a aprovação grava a conferência; nunca é obrigatória nem bloqueia (R5).
  const conferencia: Record<string, unknown> = {};
  if (acao === 'aprovar' && opcoes.conferencia) {
    const { valorEstimado, grupo } = opcoes.conferencia;
    if (valorEstimado != null) {
      const erro = conferirValor(valorEstimado, 'Valor estimado');
      if (erro) throw new ErroRequisicao(erro);
      conferencia.valor_estimado = valorEstimado;
    }
    if (grupo) Object.assign(conferencia, { grupo_id: grupo.id, grupo_nome: grupo.nome });
  }
  const autoria = { email: quem.email, agora: () => agora };
  const { colunasAlteradas } = await atualizar(
    p,
    Requisicoes,
    id,
    versao,
    { situacao: para, decidida_em: agora.toISOString(), decidida_por: quem.email, ...conferencia },
    autoria,
  );
  const confirmou =
    acao === 'aprovar' && opcoes.confirmarConflito && ehVeiculo(d, r) && conflitosDeVeiculo(d, r).some((c) => c.r.situacao === 'aprovada')
      ? 'Aprovado mesmo com outro pedido aprovado no mesmo horário (confirmado pelo Transporte).'
      : null;
  await gravarHistorico(p, id, quem.email, acao, r.situacao, para, agora, [comentario?.trim(), confirmou].filter(Boolean).join(' ') || null);
  await registrarAuditoria(p, { usuario: quem.email, acao: 'alteracao', entidade: 'Requisicoes', registroId: id, detalhes: { colunas: colunasAlteradas } });
}

export async function cancelarRequisicao(
  p: Dados,
  quem: Autorizador,
  id: string,
  versao: number,
  comentario: string | null,
  opcoes: { agora?: Date } = {},
) {
  const agora = opcoes.agora ?? new Date();
  const d = await ler(p, agora);
  const r = acharComVersao(d, id, versao);
  conferirTransicao('cancelar', r.situacao);
  if (r.situacao === 'aprovada') {
    // Só a reserva de veículo aprovada se cancela, e só pelo Transporte, com comentário (regra 6).
    if (!ehVeiculo(d, r)) throw new ErroRequisicao('Só dá para cancelar uma requisição que ainda não foi aprovada.');
    if (!doSetorTransporte(quem, d)) throw new ErroPermissao('Só o Transporte cancela uma reserva de veículo já aprovada.');
    if (!comentario?.trim()) throw new ErroRequisicao('Explique por que a reserva foi cancelada.');
  } else if (r.requisitante !== quem.email) throw new ErroPermissao('Só quem fez a requisição pode cancelá-la.');
  const { colunasAlteradas } = await atualizar(p, Requisicoes, id, versao, { situacao: 'cancelada' }, { email: quem.email, agora: () => agora });
  await gravarHistorico(p, id, quem.email, 'cancelar', r.situacao, 'cancelada', agora, comentario);
  await registrarAuditoria(p, { usuario: quem.email, acao: 'alteracao', entidade: 'Requisicoes', registroId: id, detalhes: { colunas: colunasAlteradas } });
}

/** O setor recebe a requisição aprovada e passa a atendê-la. */
export async function receberRequisicao(p: Dados, quem: Autorizador, id: string, versao: number, opcoes: { agora?: Date } = {}) {
  const agora = opcoes.agora ?? new Date();
  const d = await ler(p, agora);
  const r = acharComVersao(d, id, versao);
  conferirTransicao('receber', r.situacao);
  if (!podeAtender(quem, d, r)) throw new ErroPermissao('Só o setor responsável por este tipo de requisição pode atendê-la.');
  const { colunasAlteradas } = await atualizar(
    p,
    Requisicoes,
    id,
    versao,
    { situacao: 'em_atendimento', recebida_em: agora.toISOString(), recebida_por: quem.email },
    { email: quem.email, agora: () => agora },
  );
  await gravarHistorico(p, id, quem.email, 'receber', 'aprovada', 'em_atendimento', agora, null);
  await registrarAuditoria(p, { usuario: quem.email, acao: 'alteracao', entidade: 'Requisicoes', registroId: id, detalhes: { colunas: colunasAlteradas } });
}

/** Conclui o atendimento, com a quantidade entregue de cada item (materiais). */
export async function concluirRequisicao(
  p: Dados,
  quem: Autorizador,
  id: string,
  versao: number,
  atendidos: Record<string, number>,
  comentario: string | null,
  opcoes: { agora?: Date; resultado?: 'resolvido' | 'parcial'; valorGasto?: number | null } = {},
): Promise<Situacao> {
  const agora = opcoes.agora ?? new Date();
  const d = await ler(p, agora);
  const r = acharComVersao(d, id, versao);
  conferirTransicao('concluir', r.situacao);
  if (!podeAtender(quem, d, r)) throw new ErroPermissao('Só o setor responsável por este tipo de requisição pode atendê-la.');
  const tipo = d.tipoPorId.get(r.tipo_id);
  if (tipo && FICHA_DE_SERVICO[tipo.formulario]) return concluirServico(p, quem, r, comentario, opcoes.resultado, agora, opcoes.valorGasto);
  const valorGasto = conferirValorGasto(opcoes.valorGasto);
  const itens = (d.itensPor.get(id) ?? []).sort((a, b) => a.ordem - b.ordem);
  for (const i of itens) {
    const v = atendidos[i.id];
    if (!Number.isFinite(v) || v < 0 || v > i.quantidade)
      throw new ErroRequisicao(`Informe quanto foi entregue de "${i.descricao}" (de 0 a ${i.quantidade.toLocaleString('pt-BR')}).`);
  }
  const completa = itens.every((i) => atendidos[i.id] === i.quantidade);
  if (!completa && !comentario?.trim()) throw new ErroRequisicao('Explique por que a requisição foi atendida só em parte.');
  const para: Situacao = completa ? 'atendida' : 'atendida_parcial';
  const autoria = { email: quem.email, agora: () => agora };
  await atualizarVarios(
    p,
    RequisicaoItens,
    itens.map((i) => ({ id: i.id, versao: i.versao, mudancas: { atendido: atendidos[i.id] } })),
    autoria,
  );
  const { colunasAlteradas } = await atualizar(
    p,
    Requisicoes,
    id,
    versao,
    { situacao: para, concluida_em: agora.toISOString(), executada_por: quem.email, ...(valorGasto != null ? { valor_gasto: valorGasto } : {}) },
    autoria,
  );
  await gravarHistorico(p, id, quem.email, 'concluir', 'em_atendimento', para, agora, comentario);
  await registrarAuditoria(p, {
    usuario: quem.email,
    acao: 'alteracao',
    entidade: 'Requisicoes',
    registroId: id,
    detalhes: { colunas: [...colunasAlteradas, 'itens.atendido'] },
  });
  return para;
}

/** O setor Espaços registra o uso depois do evento: fecha a reserva (situação "Atendida"). */
export async function fecharReserva(
  p: Dados,
  quem: Autorizador,
  id: string,
  versao: number,
  fechamento: { resultado: string; texto?: string | null },
  opcoes: { agora?: Date } = {},
) {
  const agora = opcoes.agora ?? new Date();
  const d = await ler(p, agora);
  const r = acharComVersao(d, id, versao);
  if (!ehEspaco(d, r)) throw new ErroRequisicao('Só reservas de espaço têm o uso registrado.');
  if (!doSetorEspacos(quem, d)) throw new ErroPermissao('Só o setor Espaços registra o uso da reserva.');
  conferirTransicao('fechar', r.situacao);
  const x = detalhesDeEspaco(r)!;
  const c = conferirFechamento(x, fechamento.resultado, fechamento.texto, agora);
  if ('erro' in c) throw new ErroRequisicao(c.erro);
  const { colunasAlteradas } = await atualizar(
    p,
    Requisicoes,
    id,
    versao,
    {
      situacao: 'atendida',
      concluida_em: agora.toISOString(),
      executada_por: quem.email,
      detalhes: JSON.stringify({ ...x, fechamento: { resultado: c.resultado, texto: c.texto, em: agora.toISOString() } }),
    },
    { email: quem.email, agora: () => agora },
  );
  await gravarHistorico(p, id, quem.email, 'fechar', 'aprovada', 'atendida', agora, `${RESULTADOS_USO[c.resultado]}${c.texto ? `: ${c.texto}` : ''}`);
  await registrarAuditoria(p, { usuario: quem.email, acao: 'alteracao', entidade: 'Requisicoes', registroId: id, detalhes: { colunas: colunasAlteradas } });
}

/** O Transporte confirma o uso do veículo depois da saída: encerra o pedido e grava a quilometragem (regra 10). */
export async function fecharVeiculo(
  p: Dados,
  quem: Autorizador,
  id: string,
  versao: number,
  fechamento: { resultado?: string | null; problema?: string | null; kmSaida?: number | null; kmVolta?: number | null },
  opcoes: { agora?: Date } = {},
) {
  const agora = opcoes.agora ?? new Date();
  const d = await ler(p, agora);
  const r = acharComVersao(d, id, versao);
  if (!ehVeiculo(d, r)) throw new ErroRequisicao('Só pedidos de veículo têm o uso confirmado.');
  if (!doSetorTransporte(quem, d)) throw new ErroPermissao('Só o Transporte confirma o uso do veículo.');
  conferirTransicao('fechar', r.situacao);
  const x = detalhesDeVeiculo(r)!;
  const c = conferirUsoVeiculo(x, fechamento, agora);
  if ('erro' in c) throw new ErroRequisicao(c.erro);
  const autoria = { email: quem.email, agora: () => agora };
  const { colunasAlteradas } = await atualizar(p, Requisicoes, id, versao, { situacao: 'atendida', concluida_em: agora.toISOString(), executada_por: quem.email }, autoria);
  const uso = await inserir(
    p,
    VeiculoUsos,
    {
      requisicao_id: id,
      resultado: c.resultado,
      problema: c.problema,
      km_saida: c.kmSaida,
      km_volta: c.kmVolta,
      registrado_por: quem.email,
      registrado_em: agora.toISOString(),
    },
    autoria,
  );
  await gravarHistorico(
    p,
    id,
    quem.email,
    'fechar',
    'aprovada',
    'atendida',
    agora,
    `${RESULTADOS_USO_VEICULO[c.resultado]} (${c.kmVolta - c.kmSaida} km)${c.problema ? `: ${c.problema}` : ''}`,
  );
  await registrarAuditoria(p, { usuario: quem.email, acao: 'alteracao', entidade: 'Requisicoes', registroId: id, detalhes: { colunas: colunasAlteradas } });
  await registrarAuditoria(p, { usuario: quem.email, acao: 'inclusao', entidade: 'VeiculoUsos', registroId: uso.id });
}

function conferirValorGasto(v: number | null | undefined): number | null {
  if (v == null) return null;
  const erro = conferirValor(v, 'Valor gasto');
  if (erro) throw new ErroRequisicao(erro);
  return v;
}

/** Corrige o valor gasto depois de concluir (só quem atende; vai para o histórico e a auditoria). */
export async function corrigirValorGasto(p: Dados, quem: Autorizador, id: string, versao: number, valor: number | null, opcoes: { agora?: Date } = {}) {
  const agora = opcoes.agora ?? new Date();
  const d = await ler(p, agora);
  const r = acharComVersao(d, id, versao);
  if (r.situacao !== 'atendida' && r.situacao !== 'atendida_parcial') throw new ErroRequisicao('O valor gasto só pode ser informado depois de concluir o atendimento.');
  if (!podeAtender(quem, d, r)) throw new ErroPermissao('Só o setor responsável por este tipo de requisição pode informar o valor gasto.');
  const novo = conferirValorGasto(valor);
  const { colunasAlteradas } = await atualizar(p, Requisicoes, id, versao, { valor_gasto: novo }, { email: quem.email, agora: () => agora });
  await gravarHistorico(p, id, quem.email, 'Valor gasto', r.situacao, r.situacao, agora, 'Valor gasto atualizado.');
  await registrarAuditoria(p, { usuario: quem.email, acao: 'alteracao', entidade: 'Requisicoes', registroId: id, detalhes: { colunas: colunasAlteradas } });
}

/** Chamado (TI, manutenção…): concluído com o que foi feito e se resolveu tudo. */
async function concluirServico(
  p: Dados,
  quem: Autorizador,
  r: RegRequisicao,
  comentario: string | null,
  resultado: 'resolvido' | 'parcial' | undefined,
  agora: Date,
  valorGastoInformado?: number | null,
): Promise<Situacao> {
  const valorGasto = conferirValorGasto(valorGastoInformado);
  if (resultado !== 'resolvido' && resultado !== 'parcial') throw new ErroRequisicao('Diga se o problema foi resolvido.');
  if (!comentario?.trim())
    throw new ErroRequisicao(resultado === 'resolvido' ? 'Descreva o que foi feito.' : 'Explique o que foi feito e o que ficou pendente.');
  const para: Situacao = resultado === 'resolvido' ? 'atendida' : 'atendida_parcial';
  const { colunasAlteradas } = await atualizar(
    p,
    Requisicoes,
    r.id,
    r.versao,
    { situacao: para, concluida_em: agora.toISOString(), executada_por: quem.email, ...(valorGasto != null ? { valor_gasto: valorGasto } : {}) },
    { email: quem.email, agora: () => agora },
  );
  await gravarHistorico(p, r.id, quem.email, 'concluir', 'em_atendimento', para, agora, comentario);
  await registrarAuditoria(p, { usuario: quem.email, acao: 'alteracao', entidade: 'Requisicoes', registroId: r.id, detalhes: { colunas: colunasAlteradas } });
  return para;
}

// ---------------------------------------------------------------------------
// Listas, detalhe e contadores
// ---------------------------------------------------------------------------

export type Visao = 'minhas' | 'aprovar' | 'atender' | 'todas' | 'espacos' | 'fechar' | 'veiculos' | 'usar';

export interface LinhaRequisicao {
  id: string;
  versao: number;
  numero: string;
  tipo: string;
  situacao: Situacao;
  situacaoNome: string;
  requisitante: string;
  enviadaEm: string;
  centros: string;
  aprovacao: 'coordenacao' | 'diretoria';
  /** Chamados com urgência (TI): para ordenar a fila. */
  urgencia: Urgencia | null;
  prazo: { etapa: 'aprovação' | 'atendimento'; situacao: SituacaoPrazo; horas: number; limite: number } | null;
  /** Reserva de espaço: o que, quando e onde. */
  reserva: { espaco: string; data: string; inicio: string; fim: string } | null;
  /** Pedido de veículo: o que e quando; os selos de conflito e manutenção só aparecem para quem decide. */
  veiculo: { nome: string; saida: string; volta: string; conflito: boolean; manutencao: boolean } | null;
}

export async function listarRequisicoes(p: Dados, quem: Autorizador, visao: Visao, opcoes: { agora?: Date } = {}): Promise<LinhaRequisicao[]> {
  const agora = opcoes.agora ?? new Date();
  const exigido = { minhas: PERM.solicitar, aprovar: PERM.aprovar, atender: PERM.atender, todas: PERM.verTodas, espacos: PERM.espacos, fechar: PERM.espacos, veiculos: PERM.veiculos, usar: PERM.veiculos }[visao];
  if (visao === 'todas' ? !quem.temPermissao(exigido) : !quem.temPermissaoAlgumEscopo(exigido)) throw new ErroPermissao();
  const d = await ler(p, agora);
  const filtro: Record<Visao, (r: RegRequisicao) => boolean> = {
    minhas: (r) => r.requisitante === quem.email,
    aprovar: (r) => podeVer(quem, d, r) && (podeAprovar(quem, d, r) || r.decidida_por === quem.email) && r.requisitante !== quem.email,
    atender: (r) => podeAtender(quem, d, r) && !['enviada', 'devolvida', 'recusada', 'cancelada'].includes(r.situacao),
    todas: () => true,
    espacos: (r) => ehEspaco(d, r) && r.situacao === 'enviada' && podeAprovar(quem, d, r),
    veiculos: (r) => ehVeiculo(d, r) && r.situacao === 'enviada' && podeAprovar(quem, d, r),
    usar: (r) => {
      const x = ehVeiculo(d, r) ? detalhesDeVeiculo(r) : null;
      return Boolean(x) && r.situacao === 'aprovada' && doSetorTransporte(quem, d) && jaPodeConfirmarUso(x!.saida, agora);
    },
    fechar: (r) => {
      const x = ehEspaco(d, r) ? detalhesDeEspaco(r) : null;
      return Boolean(x) && r.situacao === 'aprovada' && doSetorEspacos(quem, d) && agora >= fimDaReserva(x!.data, x!.fim);
    },
  };
  return d.requisicoes
    .ativos()
    .filter(filtro[visao])
    .sort((a, b) => b.enviada_em.localeCompare(a.enviada_em))
    .map((r) => linha(d, r, agora, quem));
}

function reservaDe(d: DadosLidos, r: RegRequisicao) {
  const x = ehEspaco(d, r) ? detalhesDeEspaco(r) : null;
  return x ? { espaco: d.espacos.porId(x.espacoId)?.nome ?? '—', data: x.data, inicio: x.inicio, fim: x.fim } : null;
}

function veiculoDe(d: DadosLidos, r: RegRequisicao, quem?: Autorizador) {
  const x = ehVeiculo(d, r) ? detalhesDeVeiculo(r) : null;
  if (!x) return null;
  const vê = Boolean(quem && (doSetorTransporte(quem, d) || podeAprovar(quem, d, r)));
  const ativo = r.situacao === 'enviada' || r.situacao === 'aprovada';
  return {
    nome: d.veiculos.porId(x.veiculoId)?.nome ?? '—',
    saida: x.saida,
    volta: x.volta,
    conflito: vê && ativo && conflitosDeVeiculo(d, r).length > 0,
    manutencao: vê && ativo && manutencaoQueAtinge(d, x) !== null,
  };
}

function linha(d: DadosLidos, r: RegRequisicao, agora: Date, quem?: Autorizador): LinhaRequisicao {
  const s = sla(d, r, agora);
  const emAprovacao = r.situacao === 'enviada';
  const emAtendimento = r.situacao === 'aprovada' || r.situacao === 'em_atendimento';
  const etapa =
    emAprovacao && s
      ? { etapa: 'aprovação' as const, ...s.aprovacao }
      : emAtendimento && s?.atendimento
        ? { etapa: 'atendimento' as const, ...s.atendimento }
        : null;
  return {
    id: r.id,
    versao: r.versao,
    numero: r.numero,
    tipo: d.tipoPorId.get(r.tipo_id)?.nome ?? '—',
    situacao: r.situacao,
    situacaoNome: NOME_SITUACAO[r.situacao],
    requisitante: r.requisitante_nome,
    enviadaEm: r.enviada_em,
    centros: (d.centrosPor.get(r.id) ?? []).map((c) => d.servicoPorCodigo.get(c.servico)?.nome ?? c.servico).join(', '),
    aprovacao: r.aprovacao,
    urgencia: urgenciaDe(r.detalhes),
    reserva: reservaDe(d, r),
    veiculo: veiculoDe(d, r, quem),
    prazo: etapa ? { etapa: etapa.etapa, situacao: etapa.situacao, horas: etapa.horas, limite: etapa.prazo } : null,
  };
}

function dadosDaReserva(d: DadosLidos, r: RegRequisicao, agora: Date) {
  const x = detalhesDeEspaco(r)!;
  const e = d.espacos.porId(x.espacoId);
  const periodos = d.periodos.ativos().map((y) => ({ espacoId: y.espaco_id, inicio: y.inicio, fim: y.fim, motivo: y.motivo }));
  return {
    local: e?.local ?? null,
    capacidade: e?.capacidade ?? null,
    pessoas: x.pessoas,
    acimaDaCapacidade: Boolean(e && x.pessoas > e.capacidade),
    usoExterno: x.usoExterno,
    organizacaoExterna: x.organizacaoExterna ?? null,
    finalidade: x.finalidade,
    fechamento: x.fechamento ?? null,
    jaPodeFechar: agora >= fimDaReserva(x.data, x.fim),
    /** Período de indisponibilidade cadastrado depois da aprovação (regra 3). */
    aviso:
      r.situacao === 'aprovada' && periodoQueCobre(x.espacoId, x.data, periodos)
        ? 'O espaço ganhou um período de indisponibilidade que cobre esta data. Resolva com quem pediu.'
        : null,
  };
}

function detalheDoVeiculo(d: DadosLidos, r: RegRequisicao, quem: Autorizador, agora: Date) {
  const x = ehVeiculo(d, r) ? detalhesDeVeiculo(r) : null;
  if (!x) return null;
  const v = d.veiculos.porId(x.veiculoId);
  // Conflito e aviso de manutenção só para quem decide (regras 4 e 9); quem pede vê só o aviso curto.
  const decide = doSetorTransporte(quem, d) || podeAprovar(quem, d, r);
  const conflitos = conflitosDeVeiculo(d, r);
  const ativo = r.situacao === 'enviada' || r.situacao === 'aprovada';
  const prevista = manutencaoQueAtinge(d, x);
  return {
    nome: v?.nome ?? '—',
    placa: v?.placa ?? '—',
    capacidade: v?.capacidade ?? null,
    saida: x.saida,
    volta: x.volta,
    destino: x.destino,
    finalidade: x.finalidade,
    condutor: x.condutor,
    jaPodeConfirmarUso: jaPodeConfirmarUso(x.saida, agora),
    uso: (() => {
      const u = d.usos.ativos().find((y) => y.requisicao_id === r.id);
      return u
        ? { resultado: u.resultado, resultadoNome: RESULTADOS_USO_VEICULO[u.resultado], problema: u.problema, kmSaida: u.km_saida, kmVolta: u.km_volta, registradoEm: u.registrado_em }
        : null;
    })(),
    haConflito: ativo && conflitos.length > 0,
    avisoManutencao: ativo && prevista ? `Veículo em manutenção a partir de ${prevista.split('-').reverse().join('/')}. Resolva na mão (cancele a reserva ou devolva o pedido).` : null,
    conflitos: decide
      ? conflitos.map((c) => ({
          id: c.r.id,
          numero: c.r.numero,
          quem: c.r.requisitante_nome,
          saida: c.pedido.saida,
          volta: c.pedido.volta,
          destino: detalhesDeVeiculo(c.r)?.destino ?? '',
          situacao: c.r.situacao,
          situacaoNome: NOME_SITUACAO[c.r.situacao],
        }))
      : null,
  };
}

export async function detalharRequisicao(p: Dados, quem: Autorizador, id: string, opcoes: { agora?: Date } = {}) {
  const agora = opcoes.agora ?? new Date();
  const d = await ler(p, agora);
  const r = d.requisicoes.porId(id);
  if (!r || !r.ativo) throw new ErroRequisicao('Requisição não encontrada.');
  if (!podeVer(quem, d, r)) throw new ErroPermissao('Você não tem acesso a esta requisição.');
  const [historico] = await lerTabelas(p, [RequisicaoHistorico] as const);
  const tipo = d.tipoPorId.get(r.tipo_id);
  return {
    requisicao: r,
    tipo: tipo
      ? {
          id: tipo.id,
          nome: tipo.nome,
          formulario: tipo.formulario,
          perfil: d.perfis.ativos().find((x) => x.codigo === tipo.perfil_responsavel)?.nome ?? tipo.perfil_responsavel,
        }
      : null,
    area: d.areas.todos().find((a) => a.codigo === r.area)?.nome ?? r.area,
    centros: (d.centrosPor.get(id) ?? []).map((c: RegCentro) => ({
      servico: c.servico,
      nome: d.servicoPorCodigo.get(c.servico)?.nome ?? c.servico,
      percentual: c.percentual,
    })),
    itens: (d.itensPor.get(id) ?? []).sort((a: RegItem, b: RegItem) => a.ordem - b.ordem),
    detalhes: r.detalhes ? (JSON.parse(r.detalhes) as unknown) : null,
    historico: historico
      .todos()
      .filter((h) => h.requisicao_id === id)
      .sort((a, b) => a.em.localeCompare(b.em)),
    anexos: ((await lerAnexos(p))?.ativos() ?? [])
      .filter((a) => a.requisicao_id === id)
      .map((a) => ({ id: a.id, tipo: a.tipo, nome: a.nome, tamanho: a.tamanho, duracao: a.duracao, arquivoId: a.arquivo_id })),
    acoes: acoesPossiveis(quem, d, r),
    reserva: reservaDe(d, r) && {
      ...reservaDe(d, r)!,
      ...dadosDaReserva(d, r, agora),
      // O conflito aparece só para quem decide as reservas (regra 11).
      conflitos: quem.temPermissaoAlgumEscopo(PERM.espacos)
        ? conflitosDe(d, r).map((c) => ({
            id: c.r.id,
            numero: c.r.numero,
            quem: c.r.requisitante_nome,
            inicio: c.reserva.inicio,
            fim: c.reserva.fim,
            situacao: c.r.situacao,
            situacaoNome: NOME_SITUACAO[c.r.situacao],
          }))
        : null,
    },
    veiculo: detalheDoVeiculo(d, r, quem, agora),
    podeCorrigirValorGasto: (r.situacao === 'atendida' || r.situacao === 'atendida_parcial') && podeAtender(quem, d, r),
    sla: sla(d, r, agora),
    expediente: d.expediente,
    encerrada: SITUACOES_ENCERRADAS.includes(r.situacao),
  };
}

/** Quantas esperam por esta pessoa (para a tela inicial e o menu). */
export async function contadoresRequisicoes(p: Dados, quem: Autorizador, opcoes: { agora?: Date } = {}) {
  const agora = opcoes.agora ?? new Date();
  const d = await ler(p, agora);
  const ativas = d.requisicoes.ativos();
  return {
    aprovar: quem.temPermissaoAlgumEscopo(PERM.aprovar) ? ativas.filter((r) => r.situacao === 'enviada' && podeAprovar(quem, d, r)).length : 0,
    atender: quem.temPermissaoAlgumEscopo(PERM.atender)
      ? ativas.filter((r) => (r.situacao === 'aprovada' || r.situacao === 'em_atendimento') && podeAtender(quem, d, r)).length
      : 0,
    espacosDecidir: quem.temPermissaoAlgumEscopo(PERM.espacos) ? ativas.filter((r) => ehEspaco(d, r) && r.situacao === 'enviada' && podeAprovar(quem, d, r)).length : 0,
    espacosFechar: doSetorEspacos(quem, d)
      ? ativas.filter((r) => {
          const x = ehEspaco(d, r) ? detalhesDeEspaco(r) : null;
          return Boolean(x) && r.situacao === 'aprovada' && agora >= fimDaReserva(x!.data, x!.fim);
        }).length
      : 0,
    veiculosUsar: doSetorTransporte(quem, d)
      ? ativas.filter((r) => {
          const x = ehVeiculo(d, r) ? detalhesDeVeiculo(r) : null;
          return Boolean(x) && r.situacao === 'aprovada' && jaPodeConfirmarUso(x!.saida, agora);
        }).length
      : 0,
    veiculosDecidir: quem.temPermissaoAlgumEscopo(PERM.veiculos) ? ativas.filter((r) => ehVeiculo(d, r) && r.situacao === 'enviada' && podeAprovar(quem, d, r)).length : 0,
    devolvidas: ativas.filter((r) => r.requisitante === quem.email && r.situacao === 'devolvida').length,
  };
}

/** As três contagens do resumo diário por e-mail (entrega 7). Mesmos critérios das telas de aprovação, "Minhas" e do painel. */
export interface ContagensDoResumo {
  aprovar: number;
  devolvidas: number;
  atrasadas: number;
}

/**
 * Para cada pessoa ativa com e-mail, quantas requisições esperam por ela (aprovar), voltaram para ela ajustar
 * (devolvidas) e estão atrasadas no escopo dela (aprovação ou atendimento). Lê as planilhas uma vez só.
 * Devolve só as pessoas com ao menos uma contagem maior que zero; nada de dado da requisição sai daqui.
 */
export async function contagensDoResumo(p: Dados, agora: Date): Promise<Map<string, ContagensDoResumo>> {
  const d = await ler(p, agora);
  const [usuarios, atribuicoes, perfilPermissoes, servicos] = await lerTabelas(p, [Usuarios, Atribuicoes, PerfilPermissoes, Servicos] as const);
  const acesso = { usuarios: usuarios.ativos(), atribuicoes: atribuicoes.ativos(), perfilPermissoes: perfilPermissoes.ativos(), servicos: servicos.todos() };
  const hojeBr = new Date(agora.getTime() - 3 * 3600_000).toISOString().slice(0, 10);
  const ativas = d.requisicoes.ativos();
  const saida = new Map<string, ContagensDoResumo>();
  for (const u of usuarios.ativos()) {
    const quem = new Autorizador(u.email, acesso, { hoje: hojeBr });
    const aprovar = quem.temPermissaoAlgumEscopo(PERM.aprovar) ? ativas.filter((r) => r.situacao === 'enviada' && r.requisitante !== quem.email && podeAprovar(quem, d, r)).length : 0;
    const devolvidas = ativas.filter((r) => r.requisitante === quem.email && r.situacao === 'devolvida').length;
    const atrasadas = ativas.filter((r) => {
      const s = sla(d, r, agora);
      if (!s) return false;
      if (r.situacao === 'enviada') return podeAprovar(quem, d, r) && s.aprovacao.situacao === 'atrasada';
      if (r.situacao === 'aprovada' || r.situacao === 'em_atendimento') return podeAtender(quem, d, r) && s.atendimento?.situacao === 'atrasada';
      return false;
    }).length;
    if (aprovar + devolvidas + atrasadas > 0) saida.set(u.email, { aprovar, devolvidas, atrasadas });
  }
  return saida;
}

/** O dia (AAAA-MM-DD, Brasília) é feriado do Núcleo ou fim de semana? */
export async function diaSemExpediente(p: Dados, agora: Date): Promise<boolean> {
  const dia = new Date(agora.getTime() - 3 * 3600_000);
  const semana = dia.getUTCDay();
  if (semana === 0 || semana === 6) return true;
  const [feriados] = await lerTabelas(p, [Feriados] as const);
  return feriados.ativos().some((f) => f.data === dia.toISOString().slice(0, 10));
}

// ---------------------------------------------------------------------------
// Tipos de requisição e expediente
// ---------------------------------------------------------------------------

export interface DadosTipo {
  nome: string;
  categoria: 'material' | 'servico';
  formulario: Formulario;
  perfilResponsavel: string;
  prazoAprovacao: number;
  prazoAtendimento: number;
  descricao?: string | null;
  /** Áreas (códigos) que podem usar o tipo. Vazio = todas. */
  areas?: string[];
  /** Aceita foto e vídeo (sem informar, mantém o que estava). */
  anexos?: boolean;
}

export async function listarTipos(p: Dados, quem: Autorizador) {
  if (!quem.temPermissao(PERM.tipos)) throw new ErroPermissao();
  const d = await ler(p, new Date());
  const nomeArea = new Map(d.areas.todos().map((a) => [a.codigo, a.nome]));
  const elegiveis = new Set([...d.perfisCom(PERM.atender), PERFIL_ESPACOS, PERFIL_TRANSPORTE]);
  const nomePerfil = new Map(d.perfis.todos().map((x) => [x.codigo, x.nome]));
  const uso = agrupar(d.requisicoes.ativos(), (r) => r.tipo_id);
  const ordem = (l: RegTipo[]) => l.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  return {
    ativos: ordem(d.tipos.ativos()).map((t) => ({
      ...t,
      perfilNome: nomePerfil.get(t.perfil_responsavel) ?? t.perfil_responsavel,
      requisicoes: uso.get(t.id)?.length ?? 0,
      listaAreas: lerLista(t.areas),
      aceitaAnexos: aceitaAnexos(t),
      nomesAreas: lerLista(t.areas).map((c) => nomeArea.get(c) ?? c),
      itensAceitos: d.catalogoPor.get(t.id)?.length ?? 0,
    })),
    excluidos: ordem(d.tipos.todos().filter((t) => !t.ativo)),
    perfis: d.perfis
      .ativos()
      .filter((x) => elegiveis.has(x.codigo))
      .map((x) => ({ codigo: x.codigo, nome: x.nome })),
    areas: d.areas
      .ativos()
      .map((a) => ({ codigo: a.codigo, nome: a.nome }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    expediente: d.expediente,
  };
}

export async function salvarTipo(p: Dados, quem: Autorizador, dados: DadosTipo, existente?: { id: string; versao: number }) {
  if (!quem.temPermissao(PERM.tipos)) throw new ErroPermissao();
  const d = await ler(p, new Date());
  const areasValidas = new Set(d.areas.ativos().map((a) => a.codigo));
  const nome = dados.nome.trim().replace(/\s+/g, ' ');
  const erros: string[] = [];
  if (!nome) erros.push('Informe o nome do tipo.');
  const igual = d.tipos.todos().find((t) => t.id !== existente?.id && t.nome.toLowerCase() === nome.toLowerCase());
  if (igual) erros.push(igual.ativo ? `Já existe o tipo "${igual.nome}".` : `"${igual.nome}" está entre os desativados: reative em vez de cadastrar de novo.`);
  if (!['material', 'servico'].includes(dados.categoria)) erros.push('Escolha se é material ou serviço.');
  if (!FORMULARIOS.includes(dados.formulario)) erros.push('Escolha a ficha.');
  if (dados.formulario === 'espaco') {
    if (dados.perfilResponsavel !== PERFIL_ESPACOS) erros.push('A reserva de espaço é decidida pelo setor Espaços: escolha este setor.');
  } else if (dados.formulario === 'veiculo') {
    if (dados.perfilResponsavel !== PERFIL_TRANSPORTE) erros.push('O pedido de veículo é decidido pelo Transporte: escolha este setor.');
  } else if (!d.perfisCom(PERM.atender).has(dados.perfilResponsavel)) erros.push('Escolha o setor (perfil) que atende.');
  if ((dados.areas ?? []).some((a) => !areasValidas.has(a))) erros.push('Há área marcada que não existe mais.');
  for (const [v, rotulo] of [
    [dados.prazoAprovacao, 'aprovação'],
    [dados.prazoAtendimento, 'atendimento'],
  ] as const) {
    if (!Number.isFinite(v) || v <= 0) erros.push(`O prazo de ${rotulo} precisa ser maior que zero (em horas úteis).`);
  }
  if (erros.length) throw new ErroRequisicao(erros.join(' '));
  const campos = {
    nome,
    // Chamados (TI, manutenção…) são sempre serviço.
    categoria: FICHA_DE_SERVICO[dados.formulario] ? ('servico' as const) : dados.categoria,
    formulario: dados.formulario,
    perfil_responsavel: dados.perfilResponsavel,
    prazo_aprovacao: dados.prazoAprovacao,
    prazo_atendimento: dados.prazoAtendimento,
    descricao: dados.descricao?.trim() || null,
    areas: juntarLista(dados.areas ?? []),
    // Grupos de despesa não são mais usados nas requisições: limpa a marcação antiga.
    grupos: null,
    ...(dados.anexos === undefined ? {} : { anexos: dados.anexos ? 'sim' : 'nao' }),
  };
  if (!existente) {
    const t = await inserir(p, TiposRequisicao, campos, { email: quem.email });
    await registrarAuditoria(p, { usuario: quem.email, acao: 'inclusao', entidade: 'TiposRequisicao', registroId: t.id });
    return;
  }
  const { colunasAlteradas } = await atualizar(p, TiposRequisicao, existente.id, existente.versao, campos, { email: quem.email });
  if (colunasAlteradas.length)
    await registrarAuditoria(p, {
      usuario: quem.email,
      acao: 'alteracao',
      entidade: 'TiposRequisicao',
      registroId: existente.id,
      detalhes: { colunas: colunasAlteradas },
    });
}

export async function mudarSituacaoTipo(p: Dados, quem: Autorizador, id: string, versao: number, ativo: boolean) {
  if (!quem.temPermissao(PERM.tipos)) throw new ErroPermissao();
  const [tipos] = await lerTabelas(p, [TiposRequisicao] as const);
  const t = tipos.porId(id);
  if (!t || t.ativo === ativo) throw new ErroRequisicao('Tipo não encontrado.');
  await atualizar(p, TiposRequisicao, id, versao, { ativo }, { email: quem.email });
  await registrarAuditoria(p, {
    usuario: quem.email,
    acao: ativo ? 'alteracao' : 'encerramento',
    entidade: 'TiposRequisicao',
    registroId: id,
    detalhes: { colunas: ['ativo'] },
  });
}

export async function salvarExpediente(p: Dados, quem: Autorizador, e: Expediente) {
  if (!quem.temPermissao(PERM.tipos)) throw new ErroPermissao();
  const { conferirExpediente } = await import('../dominio/sla');
  const erros = conferirExpediente(e);
  if (erros.length) throw new ErroRequisicao(erros.join(' '));
  const [parametros] = await lerTabelas(p, [ParametrosRequisicoes] as const);
  for (const [chave, valor] of [
    ['expediente_inicio', e.inicio],
    ['expediente_fim', e.fim],
  ] as const) {
    const atual = parametros.ativos().find((x) => x.chave === chave);
    if (!atual) await inserir(p, ParametrosRequisicoes, { chave, valor }, { email: quem.email });
    else if (atual.valor !== valor) await atualizar(p, ParametrosRequisicoes, atual.id, atual.versao, { valor }, { email: quem.email });
  }
  await registrarAuditoria(p, { usuario: quem.email, acao: 'alteracao', entidade: 'ParametrosRequisicoes', detalhes: { colunas: ['expediente'] } });
}

// ---------------------------------------------------------------------------
// Fotos e vídeo (ADR-014)
// ---------------------------------------------------------------------------

export { TRECHO_MAXIMO };

async function lerAnexos(p: Dados) {
  try {
    const [tabela] = await lerTabelas(p, [RequisicaoAnexos] as const);
    return tabela;
  } catch (erro) {
    // Antes de "Preparar estrutura" criar a aba, a requisição funciona sem anexos.
    if (erro instanceof ErroEstruturaAusente) return null;
    throw erro;
  }
}

/** Confere os arquivos que vão ficar ligados à requisição (já enviados à pasta). */
async function conferirAnexosDaFicha(p: Dados, arquivos: ArmazenamentoArquivos | null, tipo: RegTipo, anexos: AnexoPedido[], requisicaoId: string | null) {
  const tabela = await lerAnexos(p);
  if (!anexos.length) return { tabela, linhas: [] };
  if (!aceitaAnexos(tipo)) throw new ErroRequisicao(`O tipo "${tipo.nome}" não aceita foto nem vídeo.`);
  if (!arquivos || !tabela) throw new ErroRequisicao('Fotos e vídeos ainda não estão ativos nesta instituição. Envie sem anexo e descreva o problema.');
  const erros = conferirQuantidade(anexos);
  const usados = new Set(
    tabela
      .ativos()
      .filter((a) => a.requisicao_id !== requisicaoId)
      .map((a) => a.arquivo_id),
  );
  const linhas: { tipo: TipoAnexo; arquivo_id: string; nome: string; mime: string; tamanho: number; duracao: number | null }[] = [];
  for (const a of anexos) {
    if (usados.has(a.arquivoId)) {
      erros.push('Um dos arquivos já pertence a outra requisição.');
      continue;
    }
    const f = await arquivos.conferir(a.arquivoId);
    if (!f) {
      erros.push(`O arquivo "${a.nome}" não chegou à pasta de anexos. Envie de novo.`);
      continue;
    }
    erros.push(...conferirArquivo({ tipo: a.tipo, mime: f.tipo, tamanho: f.tamanho, duracao: a.duracao }));
    linhas.push({ tipo: a.tipo, arquivo_id: f.id, nome: (a.nome || f.nome).slice(0, 120), mime: f.tipo, tamanho: f.tamanho, duracao: a.duracao ?? null });
  }
  if (erros.length) throw new ErroRequisicao([...new Set(erros)].join(' '));
  return { tabela, linhas };
}

/**
 * Abre o envio de uma foto ou vídeo para a pasta de anexos. O navegador manda
 * o arquivo direto para lá; o vínculo com a requisição só nasce no envio da ficha.
 */
export async function iniciarEnvioAnexo(
  p: Dados,
  quem: Autorizador,
  arquivos: ArmazenamentoArquivos | null,
  a: { tipoId: string; tipo: TipoAnexo; mime: string; tamanho: number; duracao?: number | null; origem: string },
): Promise<{ url: string }> {
  if (!quem.temPermissaoAlgumEscopo(PERM.solicitar)) throw new ErroPermissao();
  if (!arquivos) throw new ErroRequisicao('Fotos e vídeos ainda não estão ativos nesta instituição.');
  const [tipos] = await lerTabelas(p, [TiposRequisicao] as const);
  const tipo = tipos.ativos().find((t) => t.id === a.tipoId);
  if (!tipo) throw new ErroRequisicao('Escolha o tipo de requisição antes de anexar.');
  if (!aceitaAnexos(tipo)) throw new ErroRequisicao(`O tipo "${tipo.nome}" não aceita foto nem vídeo.`);
  const erros = conferirArquivo(a);
  if (erros.length) throw new ErroRequisicao(erros.join(' '));
  // Nome sem dados pessoais: só a data e o tipo.
  const ext = a.mime.split('/')[1]?.replace('quicktime', 'mov').replace('jpeg', 'jpg') ?? 'bin';
  const nome = `requisicao-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}-${a.tipo}.${ext}`;
  return arquivos.iniciarEnvio({ nome, tipo: a.mime, tamanho: a.tamanho, origem: a.origem });
}

/**
 * Lê um trecho de um anexo para mostrar no Elo, só para quem pode ver a
 * requisição. Cada trecho lido fica na auditoria (ADR-033).
 */
export async function lerAnexo(
  p: Dados,
  quem: Autorizador,
  arquivos: ArmazenamentoArquivos | null,
  anexoId: string,
  pedido: { inicio: number; fim: number | null },
) {
  if (!arquivos) throw new ErroRequisicao('Fotos e vídeos não estão ativos nesta instituição.');
  const tabela = await lerAnexos(p);
  const anexo = tabela?.porId(anexoId);
  if (!anexo || !anexo.ativo) throw new ErroRequisicao('Anexo não encontrado.');
  const d = await ler(p, new Date());
  const r = d.requisicoes.porId(anexo.requisicao_id);
  if (!r || !r.ativo || !podeVer(quem, d, r)) throw new ErroPermissao('Você não tem acesso a este anexo.');
  return lerTrechoDeAnexo(p, arquivos, anexo, pedido, { usuario: quem.email, entidade: 'RequisicaoAnexos' });
}

// ---------------------------------------------------------------------------
// Feriados: a lista vive no Núcleo; esta leitura só serve à migração
// ---------------------------------------------------------------------------

/** Feriados que o app guardava na aba própria (antes de irem para o Núcleo). A composição os copia em "Preparar estrutura". */
export async function lerFeriadosAntigos(p: Dados): Promise<{ data: string; nome: string }[]> {
  const [feriados] = await lerTabelas(p, [FeriadosRequisicoes] as const);
  return feriados.ativos().map((f) => ({ data: f.data, nome: f.nome }));
}

// ---------------------------------------------------------------------------
// Painel de prazos (SLA)
// ---------------------------------------------------------------------------

/** Últimos 6 meses até o atual (AAAA-MM), no horário de Brasília. */
export function periodoPadrao(agora: Date) {
  const ate = mesDe(agora.toISOString());
  let [a, m] = ate.split('-').map(Number);
  m -= 5;
  if (m < 1) {
    m += 12;
    a -= 1;
  }
  return { de: `${a}-${String(m).padStart(2, '0')}`, ate };
}

function listaParaPainel(d: Awaited<ReturnType<typeof ler>>, quem: Autorizador): RequisicaoParaPainel[] {
  const nomePerfil = new Map(d.perfis.todos().map((x) => [x.codigo, x.nome]));
  return d.requisicoes
    .ativos()
    .filter((r) => podeVer(quem, d, r))
    .flatMap((r) => {
      const t = d.tipoPorId.get(r.tipo_id);
      if (!t) return [];
      return [
        {
          id: r.id,
          numero: r.numero,
          tipoId: t.id,
          tipoNome: t.nome,
          setor: nomePerfil.get(t.perfil_responsavel) ?? t.perfil_responsavel,
          situacao: r.situacao,
          enviadaEm: r.enviada_em,
          decididaEm: r.decidida_em,
          // Reserva de espaço só tem prazo de aprovação (regra 9).
          concluidaEm: t.formulario === 'espaco' || t.formulario === 'veiculo' ? null : r.concluida_em,
          prazoAprovacao: t.prazo_aprovacao,
          prazoAtendimento: t.formulario === 'espaco' || t.formulario === 'veiculo' ? Number.POSITIVE_INFINITY : t.prazo_atendimento,
        },
      ];
    });
}

/**
 * Painel com as requisições que a pessoa pode ver: a Diretoria vê todas; a
 * coordenação, as do seu escopo; o setor, as dos seus tipos depois de aprovadas.
 */
export async function painelDePrazos(p: Dados, quem: Autorizador, periodo: { de?: string; ate?: string } = {}, opcoes: { agora?: Date } = {}) {
  if (!quem.temPermissaoAlgumEscopo(PERM.painel)) throw new ErroPermissao();
  const agora = opcoes.agora ?? new Date();
  const padrao = periodoPadrao(agora);
  const mes = /^\d{4}-(0[1-9]|1[0-2])$/;
  let de = periodo.de && mes.test(periodo.de) ? periodo.de : padrao.de;
  let ate = periodo.ate && mes.test(periodo.ate) ? periodo.ate : padrao.ate;
  if (de > ate) [de, ate] = [ate, de];
  const d = await ler(p, agora);
  const lista = listaParaPainel(d, quem);
  return {
    de,
    ate,
    todas: quem.temPermissao(PERM.verTodas),
    expediente: { inicio: d.expediente.inicio, fim: d.expediente.fim },
    feriadosNoPeriodo: d.feriados.ativos().filter((f) => f.data.slice(0, 7) >= de && f.data.slice(0, 7) <= ate).length,
    ...montarPainel(lista, de, ate, agora.toISOString(), d.expediente),
  };
}

// ---------------------------------------------------------------------------
// Itens aceitos por tipo (lista que quem pede escolhe)
// ---------------------------------------------------------------------------

export async function itensDoTipo(p: Dados, quem: Autorizador, tipoId: string) {
  if (!quem.temPermissao(PERM.tipos)) throw new ErroPermissao();
  const [tipos, catalogo, itens] = await lerTabelas(p, [TiposRequisicao, CatalogoItens, RequisicaoItens] as const);
  const tipo = tipos.porId(tipoId);
  if (!tipo) throw new ErroRequisicao('Tipo não encontrado.');
  const uso = agrupar(
    itens.ativos().filter((i) => i.catalogo_id),
    (i) => i.catalogo_id!,
  );
  const ordem = <T extends { descricao: string }>(l: T[]) => l.sort((a, b) => a.descricao.localeCompare(b.descricao, 'pt-BR'));
  const doTipo = catalogo.todos().filter((c) => c.tipo_id === tipoId);
  return {
    tipo,
    ativos: ordem(doTipo.filter((c) => c.ativo)).map((c) => ({ ...c, pedidos: uso.get(c.id)?.length ?? 0 })),
    excluidos: ordem(doTipo.filter((c) => !c.ativo)),
  };
}

function conferirItemCatalogo(
  existentes: { id: string; descricao: string; ativo: boolean }[],
  descricao: string,
  unidade: string,
  ignorarId?: string,
): string[] {
  const erros: string[] = [];
  if (!descricao) erros.push('Descreva o item.');
  if (!unidade) erros.push('Informe a unidade (un, kg, L, pacote…).');
  const igual = existentes.find((c) => c.id !== ignorarId && nomeComparavel(c.descricao) === nomeComparavel(descricao));
  if (igual)
    erros.push(igual.ativo ? `"${igual.descricao}" já está na lista.` : `"${igual.descricao}" está entre os excluídos: reative em vez de cadastrar de novo.`);
  return erros;
}

const limpar = (t: string) => t.trim().replace(/\s+/g, ' ');

export async function salvarItemCatalogo(
  p: Dados,
  quem: Autorizador,
  tipoId: string,
  dados: { descricao: string; unidade: string },
  existente?: { id: string; versao: number },
) {
  if (!quem.temPermissao(PERM.tipos)) throw new ErroPermissao();
  const [tipos, catalogo] = await lerTabelas(p, [TiposRequisicao, CatalogoItens] as const);
  if (!tipos.porId(tipoId)?.ativo) throw new ErroRequisicao('Tipo não encontrado.');
  const descricao = limpar(dados.descricao);
  const unidade = limpar(dados.unidade);
  const erros = conferirItemCatalogo(
    catalogo.todos().filter((c) => c.tipo_id === tipoId),
    descricao,
    unidade,
    existente?.id,
  );
  if (erros.length) throw new ErroRequisicao(erros.join(' '));
  if (!existente) {
    const c = await inserir(p, CatalogoItens, { tipo_id: tipoId, descricao, unidade }, { email: quem.email });
    await registrarAuditoria(p, { usuario: quem.email, acao: 'inclusao', entidade: 'CatalogoItens', registroId: c.id });
    return;
  }
  const { colunasAlteradas } = await atualizar(p, CatalogoItens, existente.id, existente.versao, { descricao, unidade }, { email: quem.email });
  if (colunasAlteradas.length)
    await registrarAuditoria(p, {
      usuario: quem.email,
      acao: 'alteracao',
      entidade: 'CatalogoItens',
      registroId: existente.id,
      detalhes: { colunas: colunasAlteradas },
    });
}

export async function mudarSituacaoItemCatalogo(p: Dados, quem: Autorizador, id: string, versao: number, ativo: boolean) {
  if (!quem.temPermissao(PERM.tipos)) throw new ErroPermissao();
  const [catalogo] = await lerTabelas(p, [CatalogoItens] as const);
  const c = catalogo.porId(id);
  if (!c || c.ativo === ativo) throw new ErroRequisicao('Item não encontrado.');
  await atualizar(p, CatalogoItens, id, versao, { ativo }, { email: quem.email });
  await registrarAuditoria(p, {
    usuario: quem.email,
    acao: ativo ? 'alteracao' : 'encerramento',
    entidade: 'CatalogoItens',
    registroId: id,
    detalhes: { colunas: ['ativo'] },
  });
}

export interface LinhaItemLote {
  linha: number;
  descricao: string;
  unidade: string;
  situacao: 'ok' | 'ja_existe' | 'erro';
  problema: string | null;
}

/** Lista colada da planilha (Descrição; Unidade). Não grava nada. */
export async function analisarItensEmLote(p: Dados, quem: Autorizador, tipoId: string, texto: string): Promise<LinhaItemLote[]> {
  if (!quem.temPermissao(PERM.tipos)) throw new ErroPermissao();
  const [catalogo] = await lerTabelas(p, [CatalogoItens] as const);
  const existentes = new Map(
    catalogo
      .todos()
      .filter((c) => c.tipo_id === tipoId)
      .map((c) => [nomeComparavel(c.descricao), c]),
  );
  const naLista = new Set<string>();
  const r: LinhaItemLote[] = [];
  texto.split(/\r?\n/).forEach((bruta, i) => {
    const [d = '', u = ''] = bruta.split(/\t|;/).map((x) => x.trim());
    const descricao = limpar(d);
    const unidade = limpar(u);
    if (!descricao) return;
    const chave = nomeComparavel(descricao);
    if (i === 0 && ['item', 'itens', 'descricao', 'produto'].includes(chave)) return; // cabeçalho
    const linha: LinhaItemLote = { linha: i + 1, descricao, unidade, situacao: 'ok', problema: null };
    const existe = existentes.get(chave);
    if (existe)
      Object.assign(linha, { situacao: 'ja_existe', problema: existe.ativo ? 'Já está na lista: será ignorado.' : 'Está entre os excluídos: reative.' });
    else if (naLista.has(chave)) Object.assign(linha, { situacao: 'ja_existe', problema: 'Repetido na lista: será ignorado.' });
    else if (!unidade) Object.assign(linha, { situacao: 'erro', problema: 'Falta a unidade.' });
    naLista.add(chave);
    r.push(linha);
  });
  return r;
}

export async function cadastrarItensEmLote(p: Dados, quem: Autorizador, tipoId: string, linhas: LinhaItemLote[]): Promise<number> {
  if (!quem.temPermissao(PERM.tipos)) throw new ErroPermissao();
  const [tipos] = await lerTabelas(p, [TiposRequisicao] as const);
  if (!tipos.porId(tipoId)?.ativo) throw new ErroRequisicao('Tipo não encontrado.');
  const texto = linhas
    .filter((l) => l.situacao === 'ok')
    .map((l) => `${l.descricao};${l.unidade}`)
    .join('\n');
  const conferidas = (await analisarItensEmLote(p, quem, tipoId, texto)).filter((l) => l.situacao === 'ok');
  if (conferidas.length === 0) throw new ErroRequisicao('Nenhum item pronto para cadastrar. Confira a lista de novo.');
  const [catalogo] = await lerTabelas(p, [CatalogoItens] as const);
  await inserirRegistros(
    p,
    catalogo,
    conferidas.map((l) => ({ tipo_id: tipoId, descricao: l.descricao, unidade: l.unidade })),
    { email: quem.email },
  );
  await registrarAuditoria(p, {
    usuario: quem.email,
    acao: 'inclusao',
    entidade: 'CatalogoItens',
    registroId: tipoId,
    detalhes: { emLote: conferidas.length },
  });
  return conferidas.length;
}

// ---------------------------------------------------------------------------
// Visão de ligação (ADR-022): números do serviço para a Ficha do serviço
// ---------------------------------------------------------------------------

export interface RequisicoesDoServico {
  ano: number;
  abertas: number;
  esperandoAprovacao: number;
  atrasadas: number;
  atendidasNoAno: number;
}

/**
 * Contagens das requisições que têm o serviço entre os centros de custo, só das que a pessoa já pode ver.
 * Nunca traz o nome de quem pediu.
 */
export async function requisicoesDoServico(
  p: Dados,
  quem: Autorizador,
  servico: string,
  opcoes: { agora?: Date } = {},
): Promise<Ligacao<RequisicoesDoServico>> {
  if (!quem.temPermissaoAlgumEscopo('requisicoes.acessar')) return ligacaoSemPermissao();
  const agora = opcoes.agora ?? new Date();
  const ano = Number(hoje(agora).slice(0, 4));
  const d = await ler(p, agora);
  const doServico = d.requisicoes
    .ativos()
    .filter((r) => (d.centrosPor.get(r.id) ?? []).some((c) => c.servico === servico) && podeVer(quem, d, r));
  const abertas = doServico.filter((r) => !SITUACOES_ENCERRADAS.includes(r.situacao));
  return ligacaoOk({
    ano,
    abertas: abertas.length,
    esperandoAprovacao: abertas.filter((r) => r.situacao === 'enviada').length,
    atrasadas: abertas.filter((r) => linha(d, r, agora).prazo?.situacao === 'atrasada').length,
    atendidasNoAno: doServico.filter((r) => (r.situacao === 'atendida' || r.situacao === 'atendida_parcial') && (r.concluida_em ?? '').startsWith(String(ano))).length,
  });
}

// ---------------------------------------------------------------------------
// Agenda única e busca única (ADR-024): só o que a pessoa já vê em Requisições
// ---------------------------------------------------------------------------

/** Prazo de aprovação ou de atendimento das requisições abertas que a pessoa vê (dia limite, pelo expediente e feriados). */
export async function itensDaAgenda(p: Dados, quem: Autorizador, opcoes: { agora?: Date } = {}): Promise<ItemDaAgenda[]> {
  if (!quem.temPermissaoAlgumEscopo('requisicoes.acessar')) return [];
  const d = await ler(p, opcoes.agora ?? new Date());
  const itens: ItemDaAgenda[] = [];
  for (const r of d.requisicoes.ativos().filter((x) => podeVer(quem, d, x))) {
    const tipo = d.tipoPorId.get(r.tipo_id);
    if (!tipo) continue;
    const aprovando = r.situacao === 'enviada';
    const atendendo = (r.situacao === 'aprovada' || r.situacao === 'em_atendimento') && r.decidida_em && tipo.formulario !== 'espaco' && tipo.formulario !== 'veiculo';
    if (!aprovando && !atendendo) continue;
    const data = aprovando ? diaLimite(r.enviada_em, tipo.prazo_aprovacao, d.expediente) : diaLimite(r.decidida_em!, tipo.prazo_atendimento, d.expediente);
    itens.push({
      app: 'requisicoes',
      tipo: aprovando ? 'Prazo de aprovação' : 'Prazo de atendimento',
      titulo: `Prazo de ${aprovando ? 'aprovação' : 'atendimento'} da ${r.numero}`,
      data,
      ate: null,
      mes: null,
      servico: null,
      href: `/requisicoes/${r.id}`,
      vencivel: true,
    });
  }
  return itens;
}

/** Requisições por número ou nome do tipo, só as que a pessoa já vê. Nome de quem pediu não é buscado. */
export async function buscar(p: Dados, quem: Autorizador, termo: string): Promise<ResultadoDaBusca[]> {
  if (!quem.temPermissaoAlgumEscopo('requisicoes.acessar')) return [];
  const d = await ler(p, new Date());
  return d.requisicoes
    .ativos()
    .filter((r) => (contem(r.numero, termo) || contem(d.tipoPorId.get(r.tipo_id)?.nome, termo)) && podeVer(quem, d, r))
    .slice(0, MAX_RESULTADOS_POR_APP)
    .map((r) => ({
      app: 'requisicoes',
      tipo: 'Requisição',
      titulo: r.numero,
      apoio: `${d.tipoPorId.get(r.tipo_id)?.nome ?? 'Requisição'} · ${NOME_SITUACAO[r.situacao]}`,
      href: `/requisicoes/${r.id}`,
    }));
}

// ---------------------------------------------------------------------------
// Compras ligadas a um projeto (R9): a plataforma só chama depois de confirmar que a pessoa vê o projeto
// ---------------------------------------------------------------------------

export interface CompraDoProjeto {
  id: string;
  numero: string;
  tipo: string;
  situacao: Situacao;
  situacaoNome: string;
  atividadeId: string | null;
  atividade: string | null;
  enviadaEm: string;
  concluidaEm: string | null;
  /** Informado por quem atendeu; não é o realizado oficial do Orçamento e não se soma a ele. */
  valorGasto: number | null;
}

/** Requisições ligadas ao projeto, sem o nome de quem pediu. */
export async function comprasDoProjeto(p: Dados, quem: Autorizador, projetoId: string): Promise<Ligacao<CompraDoProjeto[]>> {
  if (!quem.temPermissaoAlgumEscopo('requisicoes.acessar')) return ligacaoSemPermissao();
  const d = await ler(p, new Date());
  return ligacaoOk(
    d.requisicoes
      .ativos()
      .filter((r) => r.projeto_id === projetoId)
      .sort((a, b) => b.enviada_em.localeCompare(a.enviada_em))
      .map((r) => ({
        id: r.id,
        numero: r.numero,
        tipo: d.tipoPorId.get(r.tipo_id)?.nome ?? '—',
        situacao: r.situacao,
        situacaoNome: NOME_SITUACAO[r.situacao],
        atividadeId: r.atividade_id,
        atividade: r.atividade_descricao,
        enviadaEm: r.enviada_em,
        concluidaEm: r.concluida_em,
        valorGasto: r.valor_gasto,
      })),
  );
}

// ---------------------------------------------------------------------------
// Cadastro de espaços e períodos de indisponibilidade (só a Administração da plataforma)
// ---------------------------------------------------------------------------

export async function listarEspacos(p: Dados, quem: Autorizador) {
  if (!quem.temPermissao(PERM.tipos)) throw new ErroPermissao();
  const d = await ler(p, new Date());
  const ordem = (l: RegEspaco[]) => l.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const periodos = d.periodos.ativos();
  const monta = (e: RegEspaco) => ({ ...e, periodos: periodos.filter((x) => x.espaco_id === e.id).sort((a, b) => a.inicio.localeCompare(b.inicio)) });
  return { ativos: ordem(d.espacos.ativos()).map(monta), encerrados: ordem(d.espacos.todos().filter((e) => !e.ativo)).map(monta) };
}

export async function salvarEspaco(
  p: Dados,
  quem: Autorizador,
  dados: { nome: string; local?: string | null; capacidade: number },
  existente?: { id: string; versao: number },
) {
  if (!quem.temPermissao(PERM.tipos)) throw new ErroPermissao();
  const [espacos] = await lerTabelas(p, [Espacos] as const);
  const erros = conferirEspaco(
    dados,
    espacos
      .ativos()
      .filter((e) => e.id !== existente?.id)
      .map((e) => e.nome),
  );
  if (erros.length) throw new ErroRequisicao(erros.join(' '));
  const campos = { nome: limpar(dados.nome), local: dados.local?.trim() || null, capacidade: dados.capacidade };
  if (!existente) {
    const e = await inserir(p, Espacos, campos, { email: quem.email });
    await registrarAuditoria(p, { usuario: quem.email, acao: 'inclusao', entidade: 'Espacos', registroId: e.id });
    return;
  }
  const { colunasAlteradas } = await atualizar(p, Espacos, existente.id, existente.versao, campos, { email: quem.email });
  if (colunasAlteradas.length)
    await registrarAuditoria(p, { usuario: quem.email, acao: 'alteracao', entidade: 'Espacos', registroId: existente.id, detalhes: { colunas: colunasAlteradas } });
}

/** Encerra ou reativa o espaço (nada é apagado; pedidos antigos continuam mostrando o nome). */
export async function mudarSituacaoEspaco(p: Dados, quem: Autorizador, id: string, versao: number, ativo: boolean) {
  if (!quem.temPermissao(PERM.tipos)) throw new ErroPermissao();
  const [espacos] = await lerTabelas(p, [Espacos] as const);
  const e = espacos.porId(id);
  if (!e || e.ativo === ativo) throw new ErroRequisicao('Espaço não encontrado.');
  if (ativo && espacos.ativos().some((x) => x.nome.toLowerCase() === e.nome.toLowerCase())) throw new ErroRequisicao('Já existe um espaço ativo com este nome.');
  await atualizar(p, Espacos, id, versao, { ativo }, { email: quem.email });
  await registrarAuditoria(p, { usuario: quem.email, acao: ativo ? 'alteracao' : 'encerramento', entidade: 'Espacos', registroId: id, detalhes: { colunas: ['ativo'] } });
}

export async function adicionarPeriodoDeEspaco(p: Dados, quem: Autorizador, espacoId: string, periodo: { inicio: string; fim: string; motivo: string }) {
  if (!quem.temPermissao(PERM.tipos)) throw new ErroPermissao();
  const [espacos] = await lerTabelas(p, [Espacos] as const);
  const e = espacos.porId(espacoId);
  if (!e || !e.ativo) throw new ErroRequisicao('Espaço não encontrado.');
  const erros = conferirPeriodo(periodo);
  if (erros.length) throw new ErroRequisicao(erros.join(' '));
  const x = await inserir(p, EspacoIndisponibilidades, { espaco_id: espacoId, inicio: periodo.inicio, fim: periodo.fim, motivo: limpar(periodo.motivo) }, { email: quem.email });
  await registrarAuditoria(p, { usuario: quem.email, acao: 'inclusao', entidade: 'EspacoIndisponibilidades', registroId: x.id });
}

export async function encerrarPeriodoDeEspaco(p: Dados, quem: Autorizador, id: string, versao: number) {
  if (!quem.temPermissao(PERM.tipos)) throw new ErroPermissao();
  const [periodos] = await lerTabelas(p, [EspacoIndisponibilidades] as const);
  const x = periodos.porId(id);
  if (!x || !x.ativo) throw new ErroRequisicao('Período não encontrado.');
  await atualizar(p, EspacoIndisponibilidades, id, versao, { ativo: false }, { email: quem.email });
  await registrarAuditoria(p, { usuario: quem.email, acao: 'encerramento', entidade: 'EspacoIndisponibilidades', registroId: id, detalhes: { colunas: ['ativo'] } });
}

// ---------------------------------------------------------------------------
// Agenda dos veículos (Transporte): leitura apenas
// ---------------------------------------------------------------------------

export interface PedidoNaAgenda {
  id: string;
  numero: string;
  quem: string;
  destino: string;
  saida: string;
  volta: string;
  situacao: Situacao;
  situacaoNome: string;
}

/** Por veículo ativo, os pedidos aprovados e aguardando dos próximos 30 dias e a manutenção prevista. */
export async function agendaDeVeiculos(p: Dados, quem: Autorizador, opcoes: { agora?: Date } = {}) {
  if (!quem.temPermissaoAlgumEscopo(PERM.veiculos)) throw new ErroPermissao();
  const agora = opcoes.agora ?? new Date();
  const d = await ler(p, agora);
  const de = new Date(agora.getTime() - 3 * 3600_000).toISOString().slice(0, 16);
  const ate = new Date(agora.getTime() - 3 * 3600_000 + 30 * 86_400_000).toISOString().slice(0, 16);
  const pedidos = d.requisicoes.ativos().filter((r) => ehVeiculo(d, r) && (r.situacao === 'enviada' || r.situacao === 'aprovada'));
  return d.veiculos
    .ativos()
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    .map((v) => ({
      id: v.id,
      nome: v.nome,
      placa: v.placa,
      capacidade: v.capacidade,
      manutencaoPrevista: d.manutencaoPrevista.get(v.id) ?? null,
      pedidos: pedidos
        .flatMap((r): PedidoNaAgenda[] => {
          const x = detalhesDeVeiculo(r);
          if (!x || x.veiculoId !== v.id || x.volta < de || x.saida > ate) return [];
          return [{ id: r.id, numero: r.numero, quem: r.requisitante_nome, destino: x.destino, saida: x.saida, volta: x.volta, situacao: r.situacao, situacaoNome: NOME_SITUACAO[r.situacao] }];
        })
        .sort((a, b) => a.saida.localeCompare(b.saida)),
    }));
}

/**
 * Tempo até o atendimento completo (tela principal, ADR-055): média do envio à conclusão das requisições
 * concluídas nos últimos 3 meses que a pessoa já vê no Painel de prazos. Só leitura.
 */
export async function tempoDeAtendimento(p: Dados, quem: Autorizador, opcoes: { agora?: Date } = {}) {
  if (!quem.temPermissaoAlgumEscopo(PERM.painel)) throw new ErroPermissao();
  const agora = opcoes.agora ?? new Date();
  const ate = mesDe(agora.toISOString());
  const [a, m] = ate.split('-').map(Number);
  const t = a * 12 + (m - 1) - 2;
  const de = `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
  const d = await ler(p, agora);
  return { de, ate, ...tempoDeAtendimentoCompleto(listaParaPainel(d, quem), de, ate, d.expediente) };
}
