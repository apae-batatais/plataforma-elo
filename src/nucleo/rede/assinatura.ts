/**
 * Assinatura e pagamento das instituições (ADR-048, proposta #357).
 *
 * Regras:
 * - Só a Administração da rede (permissão "rede.assinaturas.gerenciar") cadastra assinatura, marca pagamento e estorna.
 * - Instituição sem assinatura é isenta: funciona como sempre, sem vencimento.
 * - A situação do pagamento é calculada (vencimento x hoje, em Brasília); nunca fica gravada.
 * - Marcar pagamento: novo vencimento = recebimento + 30 dias (mensal) ou + 1 ano (anual); se chegou adiantado,
 *   soma ao vencimento atual, sem perder dias.
 * - Nada é apagado: pagamento errado se corrige com estorno (novo registro). Auditoria só com colunas, nunca valores.
 * - O valor cobrado é opcional, informativo e nunca vai para auditoria.
 */
import { ErroPermissao, type Autorizador } from '@/nucleo/acesso/autorizador';
import { atualizar, inserir, lerTabela, type Dados } from '@/nucleo/dados/tabela';
import { registrarAuditoria } from '@/nucleo/auditoria/auditoria';
import { appsQueSaem, CICLOS, COMPLEMENTOS, PLANOS, type Ciclo, type Complemento, type Plano } from './planos';
import { PERMISSAO_ASSINATURAS, ErroRede, mudarSituacao } from './rede';
import { Assinaturas, Instituicoes, Pagamentos } from './tabelas';

/** Dias de tolerância depois do vencimento, antes da suspensão (decisão da Diretoria, 11/12/2026). */
export const DIAS_DE_TOLERANCIA = 5;

export type SituacaoDoPagamento = 'isenta' | 'sem_pagamento' | 'em_dia' | 'vence_hoje' | 'em_tolerancia' | 'vencida';

export const exigirAssinaturas = (quem: Autorizador) => {
  if (!quem.temPermissao(PERMISSAO_ASSINATURAS)) throw new ErroPermissao('Só a Administração da rede pode fazer isso.');
};

// ---------------------------------------------------------------------------
// Datas (AAAA-MM-DD, sem horário: o cálculo é por dia, em Brasília)
// ---------------------------------------------------------------------------

/** A data de hoje em Brasília (AAAA-MM-DD). */
export function hojeEmBrasilia(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora);
}

const paraUtc = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
const doUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const somarDias = (d: string, dias: number) => doUtc(paraUtc(d) + dias * 86_400_000);

/** Soma um ano; 29/02 vira 28/02 em ano sem bissexto. */
export function somarUmAno(d: string): string {
  const [a, m, dia] = d.split('-').map(Number);
  const ano = a + 1;
  const ultimo = new Date(Date.UTC(ano, m, 0)).getUTCDate();
  return `${ano}-${String(m).padStart(2, '0')}-${String(Math.min(dia, ultimo)).padStart(2, '0')}`;
}

export const diasEntre = (de: string, ate: string) => Math.round((paraUtc(ate) - paraUtc(de)) / 86_400_000);

// ---------------------------------------------------------------------------
// Regras puras
// ---------------------------------------------------------------------------

export function situacaoDoPagamento(vencimento: string | null | undefined, hoje: string, temAssinatura = true): SituacaoDoPagamento {
  if (!temAssinatura) return 'isenta';
  if (!vencimento) return 'sem_pagamento';
  const atraso = diasEntre(vencimento, hoje);
  if (atraso < 0) return 'em_dia';
  if (atraso === 0) return 'vence_hoje';
  return atraso <= DIAS_DE_TOLERANCIA ? 'em_tolerancia' : 'vencida';
}

/** Próximo vencimento ao marcar um pagamento. */
export function novoVencimento(ciclo: Ciclo, recebidoEm: string, vencimentoAtual: string | null | undefined): string {
  const base = vencimentoAtual && vencimentoAtual > recebidoEm ? vencimentoAtual : recebidoEm;
  return ciclo === 'anual' ? somarUmAno(base) : somarDias(base, 30);
}

const listaDe = (t: string | null) => (t ?? '').split(',').map((x) => x.trim()).filter(Boolean);
export const complementosDe = (t: string | null): Complemento[] => listaDe(t).filter((c): c is Complemento => (COMPLEMENTOS as readonly string[]).includes(c));

// ---------------------------------------------------------------------------
// Leitura
// ---------------------------------------------------------------------------

export interface LinhaAssinatura {
  id: string;
  versao: number;
  instituicao: string;
  plano: Plano;
  ciclo: Ciclo;
  complementos: Complemento[];
  vencimento: string | null;
  contatoCobranca: string;
  observacao: string | null;
  situacao: SituacaoDoPagamento;
  /** Dias até vencer (negativo = já venceu). Nulo sem vencimento. */
  diasParaVencer: number | null;
  suspensaPorFaltaDePagamento: boolean;
}

/** As assinaturas por código de instituição, com a situação calculada para o dia `hoje`. */
export async function assinaturasDaRede(p: Dados, quem: Autorizador, hoje = hojeEmBrasilia()): Promise<Map<string, LinhaAssinatura>> {
  exigirAssinaturas(quem);
  const lidas = (await lerTabela(p, Assinaturas)).ativos();
  return new Map(
    lidas.map((a) => [
      a.instituicao,
      {
        id: a.id,
        versao: a.versao,
        instituicao: a.instituicao,
        plano: a.plano,
        ciclo: a.ciclo,
        complementos: complementosDe(a.complementos),
        vencimento: a.vencimento,
        contatoCobranca: a.contato_cobranca,
        observacao: a.observacao,
        situacao: situacaoDoPagamento(a.vencimento, hoje),
        diasParaVencer: a.vencimento ? -diasEntre(a.vencimento, hoje) : null,
        suspensaPorFaltaDePagamento: a.suspensa_por_falta_de_pagamento,
      } satisfies LinhaAssinatura,
    ]),
  );
}

/** O que a instituição vê do próprio plano (sem pagamentos nem valores). Nulo = isenta. */
export interface PlanoDaInstituicao {
  plano: Plano;
  ciclo: Ciclo;
  complementos: Complemento[];
  vencimento: string | null;
  situacao: SituacaoDoPagamento;
}

/** Plano da própria instituição; a plataforma só chama com o código da instituição da requisição. */
export async function planoDaInstituicao(p: Dados, codigo: string, hoje = hojeEmBrasilia()): Promise<PlanoDaInstituicao | null> {
  const a = (await lerTabela(p, Assinaturas)).ativos().find((x) => x.instituicao === codigo);
  if (!a) return null;
  return { plano: a.plano, ciclo: a.ciclo, complementos: complementosDe(a.complementos), vencimento: a.vencimento, situacao: situacaoDoPagamento(a.vencimento, hoje) };
}

/** Quantas estão em atraso (vence hoje não conta) e quantas vencem nos próximos 7 dias. */
export function contagemDeAtencao(linhas: Iterable<LinhaAssinatura>): { emAtraso: number; vencemEm7Dias: number } {
  let emAtraso = 0;
  let vencemEm7Dias = 0;
  for (const l of linhas) {
    if (l.situacao === 'em_tolerancia' || l.situacao === 'vencida') emAtraso++;
    else if (l.diasParaVencer !== null && l.diasParaVencer >= 0 && l.diasParaVencer <= 7) vencemEm7Dias++;
  }
  return { emAtraso, vencemEm7Dias };
}

export interface LinhaPagamento {
  id: string;
  tipo: 'pagamento' | 'estorno';
  recebidoEm: string;
  ciclo: string;
  plano: string;
  valorCentavos: number | null;
  vencimentoAnterior: string | null;
  novoVencimento: string | null;
  registradoPor: string;
  /** Pagamento já anulado por um estorno. */
  estornado: boolean;
}

/** Histórico de pagamentos (mais recente primeiro) com a marca de quais já foram estornados. */
export async function historicoDePagamentos(p: Dados, quem: Autorizador, instituicao: string): Promise<LinhaPagamento[]> {
  exigirAssinaturas(quem);
  const regs = (await lerTabela(p, Pagamentos)).ativos().filter((r) => r.instituicao === instituicao);
  const pilha: string[] = [];
  const estornados = new Set<string>();
  for (const r of regs) {
    if (r.tipo === 'pagamento') pilha.push(r.id);
    else {
      const alvo = pilha.pop();
      if (alvo) estornados.add(alvo);
    }
  }
  return regs
    .map((r) => ({
      id: r.id,
      tipo: r.tipo,
      recebidoEm: r.recebido_em,
      ciclo: r.ciclo,
      plano: r.plano,
      valorCentavos: r.valor_centavos,
      vencimentoAnterior: r.vencimento_anterior,
      novoVencimento: r.novo_vencimento,
      registradoPor: r.registrado_por,
      estornado: estornados.has(r.id),
    }))
    .reverse();
}

// ---------------------------------------------------------------------------
// Gravação
// ---------------------------------------------------------------------------

async function instituicaoPorCodigo(p: Dados, codigo: string) {
  const i = (await lerTabela(p, Instituicoes)).ativos().find((x) => x.codigo === codigo);
  if (!i) throw new ErroRede('Instituição não encontrada.');
  return i;
}

export interface DadosAssinatura {
  plano: string;
  ciclo: string;
  complementos: string[];
  contatoCobranca: string;
  observacao?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Cadastra ou altera plano, ciclo, complementos e contato da assinatura. Não mexe no vencimento. */
export async function salvarAssinatura(p: Dados, quem: Autorizador, codigo: string, dados: DadosAssinatura): Promise<{ appsQueSaem: string[] }> {
  exigirAssinaturas(quem);
  await instituicaoPorCodigo(p, codigo);
  if (!(PLANOS as readonly string[]).includes(dados.plano)) throw new ErroRede('Escolha o plano.');
  if (!(CICLOS as readonly string[]).includes(dados.ciclo)) throw new ErroRede('Escolha o ciclo (mensal ou anual).');
  const contato = dados.contatoCobranca.trim().toLowerCase();
  if (!EMAIL.test(contato)) throw new ErroRede('Informe um e-mail válido para os avisos de cobrança.');
  const complementos = COMPLEMENTOS.filter((c) => dados.complementos.includes(c));
  const campos = {
    plano: dados.plano as Plano,
    ciclo: dados.ciclo as Ciclo,
    complementos: complementos.join(',') || null,
    contato_cobranca: contato,
    observacao: dados.observacao?.trim() || null,
  };
  const atual = (await lerTabela(p, Assinaturas)).ativos().find((a) => a.instituicao === codigo);
  if (!atual) {
    const nova = await inserir(
      p,
      Assinaturas,
      { instituicao: codigo, ...campos, vencimento: null, suspensa_por_falta_de_pagamento: false, aviso_vencimento_em: null, aviso_suspensao_em: null } as never,
      { email: quem.email },
    );
    await registrarAuditoria(p, { usuario: quem.email, acao: 'inclusao', entidade: 'Assinaturas', registroId: nova.id });
    return { appsQueSaem: [] };
  }
  const saem = appsQueSaem({ plano: atual.plano, complementos: complementosDe(atual.complementos) }, { plano: campos.plano, complementos });
  const { colunasAlteradas } = await atualizar(p, Assinaturas, atual.id, atual.versao, campos as never, { email: quem.email });
  if (colunasAlteradas.length) await registrarAuditoria(p, { usuario: quem.email, acao: 'alteracao', entidade: 'Assinaturas', registroId: atual.id, detalhes: { colunas: colunasAlteradas } });
  return { appsQueSaem: saem };
}

const DATA = /^\d{4}-\d{2}-\d{2}$/;

function conferirData(d: string, rotulo: string, hoje: string) {
  if (!DATA.test(d) || Number.isNaN(paraUtc(d))) throw new ErroRede(`${rotulo}: informe uma data válida.`);
  if (d > hoje) throw new ErroRede(`${rotulo} não pode ser no futuro.`);
}

/** Resumo do que acontece ao marcar o pagamento (para a janela de confirmação). */
export async function preverPagamento(p: Dados, quem: Autorizador, codigo: string, recebidoEm: string): Promise<string> {
  exigirAssinaturas(quem);
  const a = (await lerTabela(p, Assinaturas)).ativos().find((x) => x.instituicao === codigo);
  if (!a) throw new ErroRede('Cadastre o plano da instituição antes de marcar o pagamento.');
  return novoVencimento(a.ciclo, recebidoEm, a.vencimento);
}

async function reativarSePagou(p: Dados, quem: Autorizador, codigo: string): Promise<boolean> {
  const inst = await instituicaoPorCodigo(p, codigo);
  if (inst.situacao !== 'suspensa') return false;
  await mudarSituacao(p, quem, inst.id, inst.versao, 'ativa');
  return true;
}

export async function marcarPagamento(
  p: Dados,
  quem: Autorizador,
  codigo: string,
  dados: { recebidoEm?: string; valorReais?: string },
  hoje = hojeEmBrasilia(),
): Promise<{ novoVencimento: string; reativada: boolean }> {
  exigirAssinaturas(quem);
  await instituicaoPorCodigo(p, codigo);
  const a = (await lerTabela(p, Assinaturas)).ativos().find((x) => x.instituicao === codigo);
  if (!a) throw new ErroRede('Cadastre o plano da instituição antes de marcar o pagamento.');
  const recebidoEm = dados.recebidoEm?.trim() || hoje;
  conferirData(recebidoEm, 'A data de recebimento', hoje);
  let valorCentavos: number | null = null;
  if (dados.valorReais?.trim()) {
    const v = Number(dados.valorReais.trim().replace(/\./g, '').replace(',', '.'));
    if (!Number.isFinite(v) || v < 0) throw new ErroRede('Informe o valor em reais (ex.: 150,00) ou deixe em branco.');
    valorCentavos = Math.round(v * 100);
  }
  const novo = novoVencimento(a.ciclo, recebidoEm, a.vencimento);
  const pagamento = await inserir(
    p,
    Pagamentos,
    { instituicao: codigo, tipo: 'pagamento', recebido_em: recebidoEm, ciclo: a.ciclo, plano: a.plano, valor_centavos: valorCentavos, vencimento_anterior: a.vencimento, novo_vencimento: novo, registrado_por: quem.email } as never,
    { email: quem.email },
  );
  await registrarAuditoria(p, { usuario: quem.email, acao: 'inclusao', entidade: 'Pagamentos', registroId: pagamento.id });
  const { colunasAlteradas } = await atualizar(p, Assinaturas, a.id, a.versao, { vencimento: novo, aviso_vencimento_em: null, aviso_suspensao_em: null } as never, { email: quem.email });
  await registrarAuditoria(p, { usuario: quem.email, acao: 'alteracao', entidade: 'Assinaturas', registroId: a.id, detalhes: { colunas: colunasAlteradas.length ? colunasAlteradas : ['vencimento'] } });
  // Regra 7: pagar reativa só quem foi suspensa por falta de pagamento; suspensão à mão nunca é desfeita aqui.
  const reativada = a.suspensa_por_falta_de_pagamento && (await reativarSePagou(p, quem, codigo));
  return { novoVencimento: novo, reativada };
}

/** Estorna o último pagamento ainda válido: o vencimento volta ao que era antes dele. */
export async function estornarUltimoPagamento(p: Dados, quem: Autorizador, codigo: string, hoje = hojeEmBrasilia()): Promise<{ vencimento: string | null }> {
  exigirAssinaturas(quem);
  const a = (await lerTabela(p, Assinaturas)).ativos().find((x) => x.instituicao === codigo);
  if (!a) throw new ErroRede('Esta instituição não tem assinatura.');
  const historico = await historicoDePagamentos(p, quem, codigo);
  const alvo = historico.find((h) => h.tipo === 'pagamento' && !h.estornado);
  if (!alvo) throw new ErroRede('Não há pagamento para estornar.');
  const volta = alvo.vencimentoAnterior;
  const estorno = await inserir(
    p,
    Pagamentos,
    { instituicao: codigo, tipo: 'estorno', recebido_em: hoje, ciclo: alvo.ciclo, plano: alvo.plano, valor_centavos: alvo.valorCentavos, vencimento_anterior: a.vencimento, novo_vencimento: volta, registrado_por: quem.email } as never,
    { email: quem.email },
  );
  await registrarAuditoria(p, { usuario: quem.email, acao: 'inclusao', entidade: 'Pagamentos', registroId: estorno.id });
  await atualizar(p, Assinaturas, a.id, a.versao, { vencimento: volta, aviso_vencimento_em: null, aviso_suspensao_em: null } as never, { email: quem.email });
  await registrarAuditoria(p, { usuario: quem.email, acao: 'alteracao', entidade: 'Assinaturas', registroId: a.id, detalhes: { colunas: ['vencimento'] } });
  return { vencimento: volta };
}
