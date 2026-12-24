/**
 * Vagas e candidatos, do lado de quem gerencia (T3). Passam pelo `Autorizador`; o candidato nunca chega aqui (ADR-041).
 * - `talentos.vagas.gerenciar` abre e encerra vaga; o coordenador só vê e avança as da própria área ou serviço.
 * - Ler candidato e aderência é dado de quem não é funcionário: toda leitura registra `acao: 'leitura'`.
 * - Nada é apagado: encerrar a vaga marca as candidaturas em andamento como "desistiu" (motivo "Vaga encerrada").
 * - Nunca sai número de aderência, senha, token nem o código do arquivo no Drive.
 */
import { ErroPermissao, type Autorizador } from '@/nucleo/acesso/autorizador';
import { atualizar, atualizarVarios, inserir, lerTabelas, type Dados } from '@/nucleo/dados/tabela';
import { registrarAuditoria } from '@/nucleo/auditoria/auditoria';
import { Areas, Servicos } from '@/nucleo/estrutura/tabelas';
import {
  ArquivosCurriculo, Candidatos, Candidaturas, CandidaturasAderencia, Caracteristicas, Cargos, Curriculos, Experiencias, Formacoes,
  HistoricoEtapaCandidatura, ModelosEtapas, RespostasFit, Vagas,
} from '../dados/tabelas';
import { ROTULO_FAIXA, type Faixa } from '../dominio/aderencia';
import { ErroTalentos, MOTIVO_VAGA_ENCERRADA, ROTULO_SITUACAO_CANDIDATURA, type SituacaoDaCandidatura } from '../dominio/regras';
import { PERMISSAO_AVANCAR, PERMISSAO_VAGAS, PERMISSAO_VER_TODAS, etapasDaVaga, podeAvancarNaVaga, podeVerCandidatosDaVaga, type EtapaDaVaga, type RegVaga } from './processo';
import { questionarioDoCargo } from './questionario';

export interface Opcoes {
  agora?: Date;
}

const autoriaDe = (quem: Autorizador, agora: Date) => ({ email: quem.email, agora: () => agora });
const auditar = (p: Dados, quem: Autorizador, acao: 'inclusao' | 'alteracao' | 'encerramento' | 'leitura', entidade: string, registroId: string, colunas: string[], agora: Date) =>
  registrarAuditoria(p, { usuario: quem.email, acao, entidade, registroId, detalhes: { colunas } }, agora);

const limpar = (s: string) => s.trim().replace(/\s+/g, ' ');

// ------------------------------------------------------------------ vagas

export interface VagaDaTela {
  id: string;
  versao: number;
  titulo: string;
  tipo: RegVaga['tipo'];
  situacao: RegVaga['situacao'];
  cargo: string;
  /** Nome da área ou do serviço que coordena a vaga ("Toda a instituição" quando não há). */
  escopo: string;
  modelo: string;
  descricao: string;
  publicadaEm: string;
  candidaturas: number;
  emAndamento: number;
}

/** As vagas que a pessoa pode ver: RH/Diretoria, todas; coordenador, só as da própria área ou serviço. */
export async function listarVagas(p: Dados, quem: Autorizador): Promise<VagaDaTela[]> {
  const [vagas, cargos, modelos, candidaturas, areas, servicos] = await lerTabelas(p, [Vagas, Cargos, ModelosEtapas, Candidaturas, Areas, Servicos] as const);
  if (!quem.temPermissao(PERMISSAO_VAGAS) && !quem.temPermissao(PERMISSAO_VER_TODAS) && !quem.temPermissaoAlgumEscopo(PERMISSAO_AVANCAR)) throw new ErroPermissao();
  const visiveis = vagas.ativos().filter((v) => quem.temPermissao(PERMISSAO_VAGAS) || podeVerCandidatosDaVaga(quem, v));
  return visiveis
    .map((v) => {
      const dela = candidaturas.ativos().filter((c) => c.vaga_id === v.id);
      return {
        id: v.id,
        versao: v.versao,
        titulo: v.titulo,
        tipo: v.tipo,
        situacao: v.situacao,
        cargo: (v.cargo_id && cargos.porId(v.cargo_id)?.nome) || 'Sem cargo',
        escopo: (v.servico && servicos.todos().find((s) => s.codigo === v.servico)?.nome) || (v.area && areas.todos().find((a) => a.codigo === v.area)?.nome) || 'Toda a instituição',
        modelo: (v.modelo_etapas_id && modelos.porId(v.modelo_etapas_id)?.nome) || '—',
        descricao: v.descricao ?? '',
        publicadaEm: v.publicada_em,
        candidaturas: dela.length,
        emAndamento: dela.filter((c) => c.situacao === 'em_andamento').length,
      };
    })
    .sort((a, b) => (a.situacao === b.situacao ? b.publicadaEm.localeCompare(a.publicadaEm) : a.situacao === 'aberta' ? -1 : 1));
}

/**
 * Pendência do início: candidaturas em andamento em vaga comum aberta (banco de talentos não entra: não tem decisão a tomar) que a pessoa pode ver (mesma regra de visibilidade
 * de `listarVagas`: RH/Diretoria, todas; coordenação, só as vagas do próprio escopo). Só conta, não lê candidato.
 */
export async function candidaturasEsperandoDecisao(p: Dados, quem: Autorizador): Promise<number> {
  const vagas = await listarVagas(p, quem);
  return vagas.filter((v) => v.situacao === 'aberta' && v.tipo === 'vaga').reduce((soma, v) => soma + v.emAndamento, 0);
}

export interface DadosDaVaga {
  titulo: string;
  cargoId: string;
  tipo: 'vaga' | 'banco_talentos';
  /** Só vaga: o modelo de etapas depois do questionário. */
  modeloId?: string;
  /** Código da área ou do serviço (obrigatório em vaga; define o coordenador). */
  area?: string;
  servico?: string;
  descricao?: string;
}

export async function abrirVaga(p: Dados, quem: Autorizador, dados: DadosDaVaga, opcoes: Opcoes = {}): Promise<{ id: string }> {
  if (!quem.temPermissao(PERMISSAO_VAGAS)) throw new ErroPermissao();
  const agora = opcoes.agora ?? new Date();
  const titulo = limpar(dados.titulo);
  if (!titulo) throw new ErroTalentos('Informe o título da vaga.');
  if (titulo.length > 120) throw new ErroTalentos('O título passa de 120 caracteres.');
  const descricao = limpar(dados.descricao ?? '') || null;
  if (descricao && descricao.length > 1000) throw new ErroTalentos('A descrição passa de 1000 caracteres.');
  const [cargos, modelos, areas, servicos] = await lerTabelas(p, [Cargos, ModelosEtapas, Areas, Servicos] as const);
  if (!cargos.porId(dados.cargoId)?.ativo) throw new ErroTalentos('Escolha um cargo ativo para a vaga.');
  const area = dados.area?.trim() || null;
  const servico = dados.servico?.trim() || null;
  if (area && !areas.ativos().some((a) => a.codigo === area)) throw new ErroTalentos('Área não encontrada.');
  if (servico && !servicos.ativos().some((s) => s.codigo === servico)) throw new ErroTalentos('Serviço não encontrado.');
  let modeloId: string | null = null;
  if (dados.tipo === 'vaga') {
    if (!area && !servico) throw new ErroTalentos('Escolha a área ou o serviço da vaga: é dele a coordenação que acompanha os candidatos.');
    if (!dados.modeloId || !modelos.porId(dados.modeloId)?.ativo) throw new ErroTalentos('Escolha um modelo de etapas ativo.');
    modeloId = dados.modeloId;
  } else if (dados.modeloId) {
    throw new ErroTalentos('O banco de talentos não tem etapas além do questionário.');
  }
  const nova = await inserir(
    p,
    Vagas,
    { titulo, cargo_id: dados.cargoId, area, servico, tipo: dados.tipo, modelo_etapas_id: modeloId, situacao: 'aberta', descricao, publicada_em: agora.toISOString(), encerrada_em: null },
    autoriaDe(quem, agora),
  );
  await auditar(p, quem, 'inclusao', 'Vagas', nova.id, ['titulo', 'cargo_id', 'area', 'servico', 'tipo', 'modelo_etapas_id', 'situacao', 'descricao', 'publicada_em'], agora);
  return { id: nova.id };
}

/** Encerra a vaga e marca as candidaturas em andamento como "desistiu" (motivo "Vaga encerrada"). Nada é apagado. */
export async function encerrarVaga(p: Dados, quem: Autorizador, id: string, versao: number, opcoes: Opcoes = {}): Promise<{ candidaturasEncerradas: number }> {
  if (!quem.temPermissao(PERMISSAO_VAGAS)) throw new ErroPermissao();
  const agora = opcoes.agora ?? new Date();
  const [vagas, candidaturas, historico] = await lerTabelas(p, [Vagas, Candidaturas, HistoricoEtapaCandidatura] as const);
  const vaga = vagas.porId(id);
  if (!vaga) throw new ErroTalentos('Vaga não encontrada.');
  if (vaga.situacao === 'encerrada') throw new ErroTalentos('Esta vaga já está encerrada.');
  await atualizar(p, Vagas, id, versao, { situacao: 'encerrada', encerrada_em: agora.toISOString() }, autoriaDe(quem, agora));
  await auditar(p, quem, 'encerramento', 'Vagas', id, ['situacao', 'encerrada_em'], agora);
  const abertas = candidaturas.ativos().filter((c) => c.vaga_id === id && c.situacao === 'em_andamento');
  if (abertas.length) {
    await atualizarVarios(p, Candidaturas, abertas.map((c) => ({ id: c.id, versao: c.versao, mudancas: { situacao: 'desistiu' as const } })), autoriaDe(quem, agora));
    const linhas = historico.ativos().filter((h) => !h.saiu_em && abertas.some((c) => c.id === h.candidatura_id));
    await atualizarVarios(p, HistoricoEtapaCandidatura, linhas.map((h) => ({ id: h.id, versao: h.versao, mudancas: { saiu_em: agora.toISOString(), motivo: MOTIVO_VAGA_ENCERRADA } })), autoriaDe(quem, agora));
    for (const c of abertas) await auditar(p, quem, 'alteracao', 'Candidaturas', c.id, ['situacao'], agora);
  }
  return { candidaturasEncerradas: abertas.length };
}

// ------------------------------------------------------------ candidatos

export interface AderenciaDaTela {
  caracteristica: string;
  faixa: Faixa;
  rotulo: string;
}
export interface CandidatoDaVaga {
  candidaturaId: string;
  versao: number;
  nome: string;
  etapa: string;
  situacao: SituacaoDaCandidatura;
  situacaoRotulo: string;
  questionarioPendente: boolean;
  aderencia: AderenciaDaTela[];
}

function aderenciaDe(lista: { caracteristica_id: string; faixa: Faixa; candidatura_id: string }[], caracteristicas: { porId(id: string): { nome: string } | undefined }, candidaturaId: string): AderenciaDaTela[] {
  return lista
    .filter((a) => a.candidatura_id === candidaturaId)
    .map((a) => ({ caracteristica: caracteristicas.porId(a.caracteristica_id)?.nome ?? 'Característica', faixa: a.faixa, rotulo: ROTULO_FAIXA[a.faixa] }));
}

async function vagaVisivel(p: Dados, quem: Autorizador, vagaId: string): Promise<RegVaga> {
  const [vagas] = await lerTabelas(p, [Vagas] as const);
  const vaga = vagas.porId(vagaId);
  // Quem não pode ver recebe o mesmo erro de "não existe": não revela vaga de outra área.
  if (!vaga || !podeVerCandidatosDaVaga(quem, vaga)) throw new ErroTalentos('Vaga não encontrada.');
  return vaga;
}

export async function vagaDaGestao(p: Dados, quem: Autorizador, vagaId: string): Promise<{ vaga: VagaDaTela; etapas: EtapaDaVaga[]; podeAvancar: boolean; podeGerenciar: boolean }> {
  const vaga = await vagaVisivel(p, quem, vagaId);
  const vaga2 = (await listarVagas(p, quem)).find((v) => v.id === vagaId);
  if (!vaga2) throw new ErroTalentos('Vaga não encontrada.');
  return { vaga: vaga2, etapas: await etapasDaVaga(p, vaga), podeAvancar: podeAvancarNaVaga(quem, vaga), podeGerenciar: quem.temPermissao(PERMISSAO_VAGAS) };
}

/** Candidatos da vaga, com a fase e a aderência (só a faixa). Registra a leitura. */
export async function candidatosDaVaga(p: Dados, quem: Autorizador, vagaId: string, opcoes: Opcoes = {}): Promise<CandidatoDaVaga[]> {
  const agora = opcoes.agora ?? new Date();
  const vaga = await vagaVisivel(p, quem, vagaId);
  const [candidaturas, candidatos, aderencias, caracteristicas, respostas] = await lerTabelas(p, [Candidaturas, Candidatos, CandidaturasAderencia, Caracteristicas, RespostasFit] as const);
  const perguntas = vaga.cargo_id ? await questionarioDoCargo(p, vaga.cargo_id) : [];
  await auditar(p, quem, 'leitura', 'Candidaturas', vagaId, ['candidato_id', 'situacao', 'etapa_nome', 'faixa'], agora);
  return candidaturas
    .ativos()
    .filter((c) => c.vaga_id === vagaId)
    .map((c) => ({
      candidaturaId: c.id,
      versao: c.versao,
      nome: candidatos.porId(c.candidato_id)?.nome ?? 'Candidato',
      etapa: c.etapa_nome,
      situacao: c.situacao,
      situacaoRotulo: ROTULO_SITUACAO_CANDIDATURA[c.situacao],
      questionarioPendente: perguntas.length > 0 && !respostas.ativos().some((r) => r.candidatura_id === c.id),
      aderencia: aderenciaDe(aderencias.ativos(), caracteristicas, c.id),
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export interface DetalheDoCandidato {
  candidaturaId: string;
  versao: number;
  vagaId: string;
  vagaTitulo: string;
  nome: string;
  /** Só quem vê todas as candidaturas (RH/Diretoria) recebe o e-mail; a coordenação vê o nome. */
  email: string | null;
  etapaOrdem: number;
  etapa: string;
  situacao: SituacaoDaCandidatura;
  situacaoRotulo: string;
  etapas: EtapaDaVaga[];
  questionarioPendente: boolean;
  podeAvancar: boolean;
  aderencia: AderenciaDaTela[];
  curriculo: { resumo: string; telefone: string; cidade: string } | null;
  formacoes: { curso: string; instituicaoEnsino: string; nivel: string; situacao: string; inicio: string; fim: string }[];
  experiencias: { empresa: string; cargo: string; atividades: string; inicio: string; fim: string }[];
  arquivo: { nome: string; enviadoEm: string } | null;
  historico: { etapa: string; entrouEm: string; saiuEm: string | null; movidoPor: string; motivo: string | null }[];
}

export async function detalheDaCandidatura(p: Dados, quem: Autorizador, candidaturaId: string, opcoes: Opcoes = {}): Promise<DetalheDoCandidato> {
  const agora = opcoes.agora ?? new Date();
  const [candidaturas, vagas] = await lerTabelas(p, [Candidaturas, Vagas] as const);
  const c = candidaturas.porId(candidaturaId);
  const vaga = c && vagas.porId(c.vaga_id);
  if (!c || !vaga || !podeVerCandidatosDaVaga(quem, vaga)) throw new ErroTalentos('Candidatura não encontrada.');
  const [candidatos, curriculos, formacoes, experiencias, arquivos, historico, aderencias, caracteristicas, respostas] = await lerTabelas(
    p,
    [Candidatos, Curriculos, Formacoes, Experiencias, ArquivosCurriculo, HistoricoEtapaCandidatura, CandidaturasAderencia, Caracteristicas, RespostasFit] as const,
  );
  // Leitura de dado pessoal de quem não é funcionário: auditada, só com os nomes das colunas.
  await auditar(p, quem, 'leitura', 'Candidaturas', c.id, ['candidato_id', 'etapa_nome', 'situacao', 'faixa', 'curriculo'], agora);
  const candidato = candidatos.porId(c.candidato_id);
  const cur = curriculos.ativos().find((x) => x.candidato_id === c.candidato_id);
  const arq = arquivos.ativos().find((x) => x.candidato_id === c.candidato_id && !x.apagado_em);
  const perguntas = vaga.cargo_id ? await questionarioDoCargo(p, vaga.cargo_id) : [];
  return {
    candidaturaId: c.id,
    versao: c.versao,
    vagaId: vaga.id,
    vagaTitulo: vaga.titulo,
    nome: candidato?.nome ?? 'Candidato',
    email: quem.temPermissao('talentos.candidaturas.ver_todas') ? (candidato?.email ?? null) : null,
    etapaOrdem: Number(c.etapa_ordem),
    etapa: c.etapa_nome,
    situacao: c.situacao,
    situacaoRotulo: ROTULO_SITUACAO_CANDIDATURA[c.situacao],
    etapas: await etapasDaVaga(p, vaga),
    questionarioPendente: perguntas.length > 0 && !respostas.ativos().some((r) => r.candidatura_id === c.id),
    podeAvancar: podeAvancarNaVaga(quem, vaga) && c.situacao === 'em_andamento',
    aderencia: aderenciaDe(aderencias.ativos(), caracteristicas, c.id),
    curriculo: cur ? { resumo: cur.resumo ?? '', telefone: cur.telefone ?? '', cidade: cur.cidade ?? '' } : null,
    formacoes: formacoes.ativos().filter((f) => f.candidato_id === c.candidato_id).map((f) => ({ curso: f.curso ?? '', instituicaoEnsino: f.instituicao_ensino ?? '', nivel: f.nivel, situacao: f.situacao, inicio: f.inicio ?? '', fim: f.fim ?? '' })),
    experiencias: experiencias.ativos().filter((x) => x.candidato_id === c.candidato_id).map((x) => ({ empresa: x.empresa ?? '', cargo: x.cargo ?? '', atividades: x.atividades ?? '', inicio: x.inicio ?? '', fim: x.fim ?? '' })),
    arquivo: arq ? { nome: arq.nome_original ?? 'currículo', enviadoEm: arq.enviado_em } : null,
    historico: historico
      .ativos()
      .filter((h) => h.candidatura_id === c.id)
      .sort((a, b) => a.entrou_em.localeCompare(b.entrou_em))
      .map((h) => ({ etapa: h.etapa_nome, entrouEm: h.entrou_em, saiuEm: h.saiu_em, movidoPor: h.movido_por, motivo: h.motivo })),
  };
}

// ------------------------------------------------------- mover candidatura

type Movimento = { tipo: 'avancar' } | { tipo: 'voltar' } | { tipo: 'decidir'; resultado: 'aprovado' | 'reprovado' };

async function mover(p: Dados, quem: Autorizador, candidaturaId: string, versao: number, movimento: Movimento, motivoBruto: string | undefined, agora: Date): Promise<void> {
  const [candidaturas, vagas, historico, respostas] = await lerTabelas(p, [Candidaturas, Vagas, HistoricoEtapaCandidatura, RespostasFit] as const);
  const c = candidaturas.porId(candidaturaId);
  const vaga = c && vagas.porId(c.vaga_id);
  if (!c || !vaga || !podeVerCandidatosDaVaga(quem, vaga)) throw new ErroTalentos('Candidatura não encontrada.');
  // Ver sem poder avançar (ex.: "ver todas" sem "avançar") não move ninguém.
  if (!podeAvancarNaVaga(quem, vaga)) throw new ErroPermissao();
  if (c.situacao !== 'em_andamento') throw new ErroTalentos('Esta candidatura já foi encerrada e não muda mais de fase.');
  const etapas = await etapasDaVaga(p, vaga);
  if (etapas.length === 1) throw new ErroTalentos('Candidatura ao banco de talentos não tem fases: só o questionário.');
  const motivo = limpar(motivoBruto ?? '') || null;
  if (motivo && motivo.length > 300) throw new ErroTalentos('O motivo passa de 300 caracteres.');
  const atual = Number(c.etapa_ordem);
  let destino: EtapaDaVaga | null = null;
  let situacao: SituacaoDaCandidatura = 'em_andamento';
  if (movimento.tipo === 'avancar') {
    const prox = etapas.find((e) => e.ordem === atual + 1);
    if (!prox) throw new ErroTalentos('Esta já é a última etapa. Use "Aprovar" ou "Não seguir com a candidatura".');
    if (atual === 0) {
      const perguntas = vaga.cargo_id ? await questionarioDoCargo(p, vaga.cargo_id) : [];
      if (perguntas.length > 0 && !respostas.ativos().some((r) => r.candidatura_id === c.id)) throw new ErroTalentos('A pessoa ainda não respondeu o questionário; a candidatura só avança depois disso.');
    }
    destino = prox;
  } else if (movimento.tipo === 'voltar') {
    const ant = etapas.find((e) => e.ordem === atual - 1);
    if (!ant) throw new ErroTalentos('Esta já é a primeira etapa.');
    destino = ant;
  } else {
    situacao = movimento.resultado;
    if (atual === 0) throw new ErroTalentos('A decisão vem depois do questionário: avance a candidatura primeiro.');
  }
  const autoria = autoriaDe(quem, agora);
  const aberta = historico.ativos().find((h) => h.candidatura_id === c.id && !h.saiu_em);
  if (aberta) await atualizar(p, HistoricoEtapaCandidatura, aberta.id, aberta.versao, { saiu_em: agora.toISOString(), ...(destino ? {} : { motivo }) }, autoria);
  if (destino) {
    const r = await atualizar(p, Candidaturas, c.id, versao, { etapa_ordem: destino.ordem, etapa_nome: destino.nome }, autoria);
    await auditar(p, quem, 'alteracao', 'Candidaturas', c.id, r.colunasAlteradas, agora);
    const nova = await inserir(
      p,
      HistoricoEtapaCandidatura,
      { candidatura_id: c.id, etapa_ordem: destino.ordem, etapa_nome: destino.nome, entrou_em: agora.toISOString(), saiu_em: null, movido_por: quem.email, motivo },
      autoria,
    );
    await auditar(p, quem, 'inclusao', 'HistoricoEtapaCandidatura', nova.id, ['candidatura_id', 'etapa_nome', 'entrou_em', 'movido_por', 'motivo'], agora);
  } else {
    const r = await atualizar(p, Candidaturas, c.id, versao, { situacao }, autoria);
    await auditar(p, quem, 'alteracao', 'Candidaturas', c.id, r.colunasAlteradas, agora);
  }
}

export const avancarEtapa = (p: Dados, quem: Autorizador, candidaturaId: string, versao: number, dados: { motivo?: string } = {}, o: Opcoes = {}) =>
  mover(p, quem, candidaturaId, versao, { tipo: 'avancar' }, dados.motivo, o.agora ?? new Date());

export const voltarEtapa = (p: Dados, quem: Autorizador, candidaturaId: string, versao: number, dados: { motivo?: string } = {}, o: Opcoes = {}) =>
  mover(p, quem, candidaturaId, versao, { tipo: 'voltar' }, dados.motivo, o.agora ?? new Date());

export const decidirCandidatura = (p: Dados, quem: Autorizador, candidaturaId: string, versao: number, resultado: 'aprovado' | 'reprovado', dados: { motivo?: string } = {}, o: Opcoes = {}) =>
  mover(p, quem, candidaturaId, versao, { tipo: 'decidir', resultado }, dados.motivo, o.agora ?? new Date());


/** O que a tela "Abrir vaga" oferece: cargos, modelos, áreas e serviços ativos. */
export async function opcoesParaAbrirVaga(p: Dados, quem: Autorizador) {
  if (!quem.temPermissao(PERMISSAO_VAGAS)) throw new ErroPermissao();
  const [cargos, modelos, areas, servicos] = await lerTabelas(p, [Cargos, ModelosEtapas, Areas, Servicos] as const);
  return {
    cargos: cargos.ativos().map((c) => ({ id: c.id, nome: c.nome })),
    modelos: modelos.ativos().map((m) => ({ id: m.id, nome: m.nome })),
    areas: areas.ativos().map((a) => ({ codigo: a.codigo, nome: a.nome })),
    servicos: servicos.ativos().map((s) => ({ codigo: s.codigo, nome: s.nome })),
  };
}
