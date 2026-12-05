/**
 * Vagas abertas e candidaturas, do lado do candidato (T3). A identidade vem sempre da sessão (ADR-041):
 * o candidato só lê e grava as próprias candidaturas, nunca move etapa e nunca vê a própria aderência.
 * Resposta do questionário é gravada uma vez e não é relida depois de enviada.
 */
import { inserir, inserirVarios, lerTabela, lerTabelas, type Planilhas } from '@/nucleo/armazenamento/tabela';
import { Candidaturas, CandidaturasAderencia, Cargos, HistoricoEtapaCandidatura, RespostasFit, Vagas } from '../dados/tabelas';
import { NIVEL_MAXIMO, NIVEL_MINIMO } from '../dominio/aderencia';
import { ErroTalentos, ETAPA_QUESTIONARIO, ROTULO_SITUACAO_CANDIDATURA, type SituacaoDaCandidatura } from '../dominio/regras';
import { auditar, autoriaDe, exigirCandidato, quemFez } from './base';
import { aderenciaAoCargo, questionarioDoCargo, type PerguntaDoQuestionario } from './questionario';

export interface VagaAberta {
  id: string;
  titulo: string;
  tipo: 'vaga' | 'banco_talentos';
  cargo: string;
  descricao: string;
  publicadaEm: string;
}

/** Vagas com situação "aberta": é o que o visitante e o candidato veem. Nada de área, modelo ou coordenação. */
export async function vagasAbertas(p: Planilhas): Promise<VagaAberta[]> {
  const [vagas, cargos] = await lerTabelas(p, [Vagas, Cargos] as const);
  return vagas
    .ativos()
    .filter((v) => v.situacao === 'aberta')
    .map((v) => ({ id: v.id, titulo: v.titulo, tipo: v.tipo, cargo: (v.cargo_id && cargos.porId(v.cargo_id)?.nome) || '', descricao: v.descricao ?? '', publicadaEm: v.publicada_em }))
    .sort((a, b) => b.publicadaEm.localeCompare(a.publicadaEm));
}

/** Candidata o candidato da sessão à vaga aberta: uma candidatura por vaga, começando na etapa "Questionário". */
export async function candidatar(p: Planilhas, sessao: unknown, vagaId: string, agora = new Date()): Promise<{ id: string }> {
  const { candidatoId } = exigirCandidato(sessao as never);
  const [vagas, candidaturas] = await lerTabelas(p, [Vagas, Candidaturas] as const);
  const vaga = vagas.porId(vagaId);
  if (!vaga || !vaga.ativo || vaga.situacao !== 'aberta') throw new ErroTalentos('Esta vaga não está mais aberta.');
  if (candidaturas.todos().some((c) => c.candidato_id === candidatoId && c.vaga_id === vagaId)) throw new ErroTalentos('Você já se candidatou a esta vaga. Acompanhe em "Minhas candidaturas".');
  const autoria = autoriaDe(candidatoId, agora);
  const nova = await inserir(p, Candidaturas, { candidato_id: candidatoId, vaga_id: vagaId, etapa_ordem: ETAPA_QUESTIONARIO.ordem, etapa_nome: ETAPA_QUESTIONARIO.nome, situacao: 'em_andamento' }, autoria);
  await auditar(p, candidatoId, 'inclusao', 'Candidaturas', nova.id, ['candidato_id', 'vaga_id', 'etapa_ordem', 'etapa_nome', 'situacao'], agora);
  const h = await inserir(
    p,
    HistoricoEtapaCandidatura,
    { candidatura_id: nova.id, etapa_ordem: ETAPA_QUESTIONARIO.ordem, etapa_nome: ETAPA_QUESTIONARIO.nome, entrou_em: agora.toISOString(), saiu_em: null, movido_por: quemFez(candidatoId), motivo: null },
    autoria,
  );
  await auditar(p, candidatoId, 'inclusao', 'HistoricoEtapaCandidatura', h.id, ['candidatura_id', 'etapa_nome', 'entrou_em', 'movido_por'], agora);
  return { id: nova.id };
}

export interface MinhaCandidatura {
  id: string;
  vagaTitulo: string;
  tipo: 'vaga' | 'banco_talentos';
  /** Fase atual, como o candidato vê ("Questionário", "Entrevista com RH"…). */
  fase: string;
  situacao: SituacaoDaCandidatura;
  situacaoRotulo: string;
  questionarioPendente: boolean;
  desde: string;
}

async function perguntasPendentes(p: Planilhas, cargoId: string | null, candidaturaId: string, jaRespondeu: boolean): Promise<PerguntaDoQuestionario[]> {
  if (jaRespondeu || !cargoId) return [];
  return questionarioDoCargo(p, cargoId);
}

export async function minhasCandidaturas(p: Planilhas, sessao: unknown): Promise<MinhaCandidatura[]> {
  const { candidatoId } = exigirCandidato(sessao as never);
  const [candidaturas, vagas, respostas] = await lerTabelas(p, [Candidaturas, Vagas, RespostasFit] as const);
  const lista: MinhaCandidatura[] = [];
  for (const c of candidaturas.ativos().filter((x) => x.candidato_id === candidatoId)) {
    const vaga = vagas.porId(c.vaga_id);
    if (!vaga) continue;
    const pendentes = c.situacao === 'em_andamento' && c.etapa_ordem === 0 ? await perguntasPendentes(p, vaga.cargo_id, c.id, respostas.ativos().some((r) => r.candidatura_id === c.id)) : [];
    lista.push({
      id: c.id,
      vagaTitulo: vaga.titulo,
      tipo: vaga.tipo,
      fase: c.etapa_nome,
      situacao: c.situacao,
      situacaoRotulo: ROTULO_SITUACAO_CANDIDATURA[c.situacao],
      questionarioPendente: pendentes.length > 0,
      desde: c.criado_em,
    });
  }
  return lista.sort((a, b) => b.desde.localeCompare(a.desde));
}

async function minhaCandidatura(p: Planilhas, candidatoId: string, candidaturaId: string) {
  const [candidaturas, vagas] = await lerTabelas(p, [Candidaturas, Vagas] as const);
  const c = candidaturas.porId(candidaturaId);
  // Candidatura de outra pessoa responde igual a "não existe".
  if (!c || c.candidato_id !== candidatoId) throw new ErroTalentos('Candidatura não encontrada.');
  const vaga = vagas.porId(c.vaga_id);
  if (!vaga) throw new ErroTalentos('Candidatura não encontrada.');
  return { c, vaga };
}

/** Perguntas que faltam responder (só o texto e a escala; nunca o nível esperado). Vazio se já respondeu. */
export async function questionarioDaCandidatura(p: Planilhas, sessao: unknown, candidaturaId: string): Promise<{ vagaTitulo: string; perguntas: PerguntaDoQuestionario[] }> {
  const { candidatoId } = exigirCandidato(sessao as never);
  const { c, vaga } = await minhaCandidatura(p, candidatoId, candidaturaId);
  if (c.situacao !== 'em_andamento') return { vagaTitulo: vaga.titulo, perguntas: [] };
  const respostas = await lerTabela(p, RespostasFit);
  const perguntas = await perguntasPendentes(p, vaga.cargo_id, c.id, respostas.ativos().some((r) => r.candidatura_id === c.id));
  return { vagaTitulo: vaga.titulo, perguntas };
}

/** Grava as respostas (uma vez) e a faixa de aderência de cada característica, como estava o cargo na hora. */
export async function responderQuestionario(p: Planilhas, sessao: unknown, candidaturaId: string, respostas: readonly { perguntaId: string; valor: number }[], agora = new Date()): Promise<void> {
  const { candidatoId } = exigirCandidato(sessao as never);
  const { c, vaga } = await minhaCandidatura(p, candidatoId, candidaturaId);
  if (c.situacao !== 'em_andamento') throw new ErroTalentos('Esta candidatura está encerrada.');
  const [ja] = await lerTabelas(p, [RespostasFit] as const);
  if (ja.ativos().some((r) => r.candidatura_id === c.id)) throw new ErroTalentos('Você já respondeu o questionário desta candidatura.');
  const perguntas = vaga.cargo_id ? await questionarioDoCargo(p, vaga.cargo_id) : [];
  if (perguntas.length === 0) throw new ErroTalentos('Esta vaga não tem perguntas para responder.');
  const porPergunta = new Map(respostas.map((r) => [r.perguntaId, r.valor]));
  for (const q of perguntas) {
    const v = porPergunta.get(q.id);
    if (v === undefined || !Number.isInteger(v) || v < NIVEL_MINIMO || v > NIVEL_MAXIMO) throw new ErroTalentos(`Responda todas as perguntas com um valor de ${NIVEL_MINIMO} a ${NIVEL_MAXIMO}.`);
  }
  const doQuestionario = perguntas.map((q) => ({ perguntaId: q.id, valor: porPergunta.get(q.id)! }));
  const autoria = autoriaDe(candidatoId, agora);
  const tabelaRespostas = await lerTabela(p, RespostasFit);
  await inserirVarios(
    p,
    tabelaRespostas,
    doQuestionario.map((r) => ({ candidatura_id: c.id, pergunta_id: r.perguntaId, resposta: r.valor, respondido_em: agora.toISOString() })),
    autoria,
  );
  await auditar(p, candidatoId, 'inclusao', 'RespostasFit', c.id, ['candidatura_id', 'pergunta_id', 'resposta', 'respondido_em'], agora);
  // A média nunca é gravada: só a faixa de cada característica com resposta.
  const faixas = (await aderenciaAoCargo(p, vaga.cargo_id!, doQuestionario)).flatMap((a) => (a.faixa ? [{ candidatura_id: c.id, caracteristica_id: a.caracteristicaId, faixa: a.faixa, calculada_em: agora.toISOString() }] : []));
  if (faixas.length) {
    await inserirVarios(p, await lerTabela(p, CandidaturasAderencia), faixas, autoria);
    await auditar(p, candidatoId, 'inclusao', 'CandidaturasAderencia', c.id, ['candidatura_id', 'caracteristica_id', 'faixa', 'calculada_em'], agora);
  }
}
