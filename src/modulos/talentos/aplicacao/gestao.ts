/**
 * Cargos, características, nível esperado e perguntas do fit cultural (T2). Casos de uso de quem gerencia
 * (RH/DP, Diretoria): passam pelo `Autorizador`; o candidato nunca chega aqui (ADR-041).
 * Nada é apagado: item retirado ou desativado fica com `ativo = FALSE` e some só do que é novo.
 */
import { ErroPermissao, type Autorizador } from '@/nucleo/acesso/autorizador';
import { atualizar, inserir, lerTabelas, type Planilhas } from '@/nucleo/armazenamento/tabela';
import { registrarAuditoria } from '@/nucleo/auditoria/auditoria';
import { Cargos, Caracteristicas, CaracteristicasCargo, PerguntasFit } from '../dados/tabelas';
import { ESCALA_DAS_PERGUNTAS, nivelValido, NIVEL_MAXIMO, NIVEL_MINIMO } from '../dominio/aderencia';
import { ErroTalentos } from '../dominio/regras';

export const PERMISSAO_CARGOS = 'talentos.cargos.gerenciar';

export interface Opcoes {
  agora?: Date;
}

const autoriaDe = (quem: Autorizador, agora: Date) => ({ email: quem.email, agora: () => agora });
const auditar = (p: Planilhas, quem: Autorizador, acao: 'inclusao' | 'alteracao' | 'encerramento', entidade: string, registroId: string, colunas: string[], agora: Date) =>
  registrarAuditoria(p, { usuario: quem.email, acao, entidade, registroId, detalhes: { colunas } }, agora);

function exigir(quem: Autorizador) {
  if (!quem.temPermissao(PERMISSAO_CARGOS)) throw new ErroPermissao();
}

const limpar = (s: string) => s.trim().replace(/\s+/g, ' ');
const igual = (a: string, b: string) => a.toLocaleLowerCase('pt-BR') === b.toLocaleLowerCase('pt-BR');

function nomeConfere(bruto: string, rotulo: string, max = 80): string {
  const nome = limpar(bruto);
  if (!nome) throw new ErroTalentos(`Informe o nome ${rotulo}.`);
  if (nome.length > max) throw new ErroTalentos(`O nome ${rotulo} passa de ${max} caracteres.`);
  return nome;
}

function textoDaPergunta(bruto: string): string {
  const t = limpar(bruto);
  if (!t) throw new ErroTalentos('Escreva a pergunta.');
  if (t.length > 300) throw new ErroTalentos('A pergunta passa de 300 caracteres.');
  return t;
}

// ---------------------------------------------------------------- leitura

export interface PerguntaDaTela {
  id: string;
  versao: number;
  texto: string;
  ativo: boolean;
}
export interface CaracteristicaDaTela {
  id: string;
  versao: number;
  nome: string;
  ativo: boolean;
  perguntas: PerguntaDaTela[];
}
export interface CargoDaTela {
  id: string;
  versao: number;
  nome: string;
  descricao: string;
  ativo: boolean;
  /** Características ativas do cargo, com o nível esperado (1 a 5). */
  caracteristicas: { ligacaoId: string; versao: number; caracteristicaId: string; nome: string; nivel: number; ativa: boolean }[];
}

export async function listarCargos(p: Planilhas, quem: Autorizador): Promise<CargoDaTela[]> {
  exigir(quem);
  const [cargos, caracteristicas, ligacoes] = await lerTabelas(p, [Cargos, Caracteristicas, CaracteristicasCargo] as const);
  return cargos.todos().map((c) => ({
    id: c.id,
    versao: c.versao,
    nome: c.nome,
    descricao: c.descricao ?? '',
    ativo: c.ativo,
    caracteristicas: ligacoes
      .ativos()
      .filter((l) => l.cargo_id === c.id)
      .map((l) => ({ l, car: caracteristicas.porId(l.caracteristica_id) }))
      .filter((x): x is { l: typeof x.l; car: NonNullable<typeof x.car> } => !!x.car)
      .map(({ l, car }) => ({ ligacaoId: l.id, versao: l.versao, caracteristicaId: car.id, nome: car.nome, nivel: Number(l.nivel_esperado), ativa: car.ativo })),
  }));
}

export async function listarCaracteristicas(p: Planilhas, quem: Autorizador): Promise<CaracteristicaDaTela[]> {
  exigir(quem);
  const [caracteristicas, perguntas] = await lerTabelas(p, [Caracteristicas, PerguntasFit] as const);
  return caracteristicas.todos().map((c) => ({
    id: c.id,
    versao: c.versao,
    nome: c.nome,
    ativo: c.ativo,
    perguntas: perguntas
      .todos()
      .filter((q) => q.caracteristica_id === c.id)
      .map((q) => ({ id: q.id, versao: q.versao, texto: q.texto, ativo: q.ativo })),
  }));
}

// ---------------------------------------------------------------- cargos

export async function criarCargo(p: Planilhas, quem: Autorizador, dados: { nome: string; descricao?: string }, opcoes: Opcoes = {}): Promise<{ id: string }> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const nome = nomeConfere(dados.nome, 'do cargo');
  const descricao = limpar(dados.descricao ?? '') || null;
  if (descricao && descricao.length > 500) throw new ErroTalentos('A descrição passa de 500 caracteres.');
  const [cargos] = await lerTabelas(p, [Cargos] as const);
  if (cargos.todos().some((c) => igual(c.nome, nome))) throw new ErroTalentos('Já existe um cargo com este nome (ele pode estar desativado).');
  const novo = await inserir(p, Cargos, { nome, descricao }, autoriaDe(quem, agora));
  await auditar(p, quem, 'inclusao', 'Cargos', novo.id, ['nome', 'descricao'], agora);
  return { id: novo.id };
}

export async function editarCargo(p: Planilhas, quem: Autorizador, id: string, versao: number, dados: { nome: string; descricao?: string }, opcoes: Opcoes = {}): Promise<void> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const nome = nomeConfere(dados.nome, 'do cargo');
  const descricao = limpar(dados.descricao ?? '') || null;
  if (descricao && descricao.length > 500) throw new ErroTalentos('A descrição passa de 500 caracteres.');
  const [cargos] = await lerTabelas(p, [Cargos] as const);
  if (!cargos.porId(id)) throw new ErroTalentos('Cargo não encontrado.');
  if (cargos.todos().some((c) => c.id !== id && igual(c.nome, nome))) throw new ErroTalentos('Já existe um cargo com este nome (ele pode estar desativado).');
  const r = await atualizar(p, Cargos, id, versao, { nome, descricao }, autoriaDe(quem, agora));
  if (r.colunasAlteradas.length) await auditar(p, quem, 'alteracao', 'Cargos', id, r.colunasAlteradas, agora);
}

export async function mudarSituacaoCargo(p: Planilhas, quem: Autorizador, id: string, versao: number, ativo: boolean, opcoes: Opcoes = {}): Promise<void> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const [cargos] = await lerTabelas(p, [Cargos] as const);
  const atual = cargos.porId(id);
  if (!atual) throw new ErroTalentos('Cargo não encontrado.');
  if (atual.ativo === ativo) throw new ErroTalentos(ativo ? 'Este cargo já está ativo.' : 'Este cargo já está desativado.');
  await atualizar(p, Cargos, id, versao, { ativo }, autoriaDe(quem, agora));
  await auditar(p, quem, ativo ? 'alteracao' : 'encerramento', 'Cargos', id, ['ativo'], agora);
}

// ------------------------------------------------- características do cargo

export async function criarCaracteristica(p: Planilhas, quem: Autorizador, nomeBruto: string, opcoes: Opcoes = {}): Promise<{ id: string }> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const nome = nomeConfere(nomeBruto, 'da característica', 60);
  const [lista] = await lerTabelas(p, [Caracteristicas] as const);
  if (lista.todos().some((c) => igual(c.nome, nome))) throw new ErroTalentos('Já existe uma característica com este nome (ela pode estar desativada).');
  const nova = await inserir(p, Caracteristicas, { nome }, autoriaDe(quem, agora));
  await auditar(p, quem, 'inclusao', 'Caracteristicas', nova.id, ['nome'], agora);
  return { id: nova.id };
}

export async function mudarSituacaoCaracteristica(p: Planilhas, quem: Autorizador, id: string, versao: number, ativo: boolean, opcoes: Opcoes = {}): Promise<void> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const [lista] = await lerTabelas(p, [Caracteristicas] as const);
  const atual = lista.porId(id);
  if (!atual) throw new ErroTalentos('Característica não encontrada.');
  if (atual.ativo === ativo) throw new ErroTalentos(ativo ? 'Esta característica já está ativa.' : 'Esta característica já está desativada.');
  await atualizar(p, Caracteristicas, id, versao, { ativo }, autoriaDe(quem, agora));
  await auditar(p, quem, ativo ? 'alteracao' : 'encerramento', 'Caracteristicas', id, ['ativo'], agora);
}

/** Liga uma característica a um cargo com o nível esperado (1 a 5); se já estiver ligada, só muda o nível. */
export async function definirNivelEsperado(p: Planilhas, quem: Autorizador, dados: { cargoId: string; caracteristicaId: string; nivel: number }, opcoes: Opcoes = {}): Promise<void> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  if (!nivelValido(dados.nivel)) throw new ErroTalentos(`O nível esperado vai de ${NIVEL_MINIMO} a ${NIVEL_MAXIMO}.`);
  const [cargos, caracteristicas, ligacoes] = await lerTabelas(p, [Cargos, Caracteristicas, CaracteristicasCargo] as const);
  const cargo = cargos.porId(dados.cargoId);
  const car = caracteristicas.porId(dados.caracteristicaId);
  if (!cargo || !cargo.ativo) throw new ErroTalentos('Cargo não encontrado ou desativado.');
  if (!car || !car.ativo) throw new ErroTalentos('Característica não encontrada ou desativada.');
  const atual = ligacoes.todos().find((l) => l.cargo_id === cargo.id && l.caracteristica_id === car.id);
  if (!atual) {
    const nova = await inserir(p, CaracteristicasCargo, { cargo_id: cargo.id, caracteristica_id: car.id, nivel_esperado: dados.nivel }, autoriaDe(quem, agora));
    await auditar(p, quem, 'inclusao', 'CaracteristicasCargo', nova.id, ['cargo_id', 'caracteristica_id', 'nivel_esperado'], agora);
    return;
  }
  const r = await atualizar(p, CaracteristicasCargo, atual.id, atual.versao, { nivel_esperado: dados.nivel, ativo: true }, autoriaDe(quem, agora));
  if (r.colunasAlteradas.length) await auditar(p, quem, 'alteracao', 'CaracteristicasCargo', atual.id, r.colunasAlteradas, agora);
}

/** Tira a característica do cargo (fica `ativo = FALSE`; candidaturas antigas guardam a aderência da época). */
export async function retirarCaracteristicaDoCargo(p: Planilhas, quem: Autorizador, ligacaoId: string, versao: number, opcoes: Opcoes = {}): Promise<void> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const [ligacoes] = await lerTabelas(p, [CaracteristicasCargo] as const);
  if (!ligacoes.porId(ligacaoId)) throw new ErroTalentos('Esta característica não está ligada ao cargo.');
  await atualizar(p, CaracteristicasCargo, ligacaoId, versao, { ativo: false }, autoriaDe(quem, agora));
  await auditar(p, quem, 'encerramento', 'CaracteristicasCargo', ligacaoId, ['ativo'], agora);
}

// -------------------------------------------------------------- perguntas

export async function criarPergunta(p: Planilhas, quem: Autorizador, dados: { caracteristicaId: string; texto: string }, opcoes: Opcoes = {}): Promise<{ id: string }> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const texto = textoDaPergunta(dados.texto);
  const [caracteristicas, perguntas] = await lerTabelas(p, [Caracteristicas, PerguntasFit] as const);
  const car = caracteristicas.porId(dados.caracteristicaId);
  if (!car || !car.ativo) throw new ErroTalentos('Característica não encontrada ou desativada.');
  if (perguntas.ativos().some((q) => q.caracteristica_id === car.id && igual(q.texto, texto))) throw new ErroTalentos('Esta característica já tem uma pergunta igual.');
  const nova = await inserir(p, PerguntasFit, { caracteristica_id: car.id, texto, escala_max: ESCALA_DAS_PERGUNTAS }, autoriaDe(quem, agora));
  await auditar(p, quem, 'inclusao', 'PerguntasFit', nova.id, ['caracteristica_id', 'texto', 'escala_max'], agora);
  return { id: nova.id };
}

export async function editarPergunta(p: Planilhas, quem: Autorizador, id: string, versao: number, textoBruto: string, opcoes: Opcoes = {}): Promise<void> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const texto = textoDaPergunta(textoBruto);
  const [perguntas] = await lerTabelas(p, [PerguntasFit] as const);
  if (!perguntas.porId(id)) throw new ErroTalentos('Pergunta não encontrada.');
  const r = await atualizar(p, PerguntasFit, id, versao, { texto }, autoriaDe(quem, agora));
  if (r.colunasAlteradas.length) await auditar(p, quem, 'alteracao', 'PerguntasFit', id, r.colunasAlteradas, agora);
}

export async function mudarSituacaoPergunta(p: Planilhas, quem: Autorizador, id: string, versao: number, ativo: boolean, opcoes: Opcoes = {}): Promise<void> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const [perguntas] = await lerTabelas(p, [PerguntasFit] as const);
  const atual = perguntas.porId(id);
  if (!atual) throw new ErroTalentos('Pergunta não encontrada.');
  if (atual.ativo === ativo) throw new ErroTalentos(ativo ? 'Esta pergunta já está ativa.' : 'Esta pergunta já está desativada.');
  await atualizar(p, PerguntasFit, id, versao, { ativo }, autoriaDe(quem, agora));
  await auditar(p, quem, ativo ? 'alteracao' : 'encerramento', 'PerguntasFit', id, ['ativo'], agora);
}
