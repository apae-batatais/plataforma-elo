/**
 * Modelos de etapas (T3): a lista de fases que vem depois do "Questionário" (que é fixo e não faz parte do modelo).
 * Só quem tem `talentos.modelos_etapas.gerenciar` mexe. Modelo usado por vaga aberta não muda: copie para um novo.
 * Nada é apagado: etapa retirada fica `ativo = FALSE`.
 */
import { ErroPermissao, type Autorizador } from '@/nucleo/acesso/autorizador';
import { atualizar, inserir, lerTabelas, type Planilhas } from '@/nucleo/armazenamento/tabela';
import { registrarAuditoria } from '@/nucleo/auditoria/auditoria';
import { EtapasDoModelo, ModelosEtapas, Vagas } from '../dados/tabelas';
import { CATALOGO_DE_ETAPAS, ErroTalentos, ETAPA_QUESTIONARIO, MAXIMO_DE_ETAPAS } from '../dominio/regras';
import { PERMISSAO_MODELOS } from './processo';

export interface Opcoes {
  agora?: Date;
}

const autoriaDe = (quem: Autorizador, agora: Date) => ({ email: quem.email, agora: () => agora });
const auditar = (p: Planilhas, quem: Autorizador, acao: 'inclusao' | 'alteracao' | 'encerramento', entidade: string, registroId: string, colunas: string[], agora: Date) =>
  registrarAuditoria(p, { usuario: quem.email, acao, entidade, registroId, detalhes: { colunas } }, agora);

function exigir(quem: Autorizador) {
  if (!quem.temPermissao(PERMISSAO_MODELOS)) throw new ErroPermissao();
}

const limpar = (s: string) => s.trim().replace(/\s+/g, ' ');
const igual = (a: string, b: string) => a.toLocaleLowerCase('pt-BR') === b.toLocaleLowerCase('pt-BR');

function nomeDoModelo(bruto: string): string {
  const nome = limpar(bruto);
  if (!nome) throw new ErroTalentos('Informe o nome do modelo.');
  if (nome.length > 80) throw new ErroTalentos('O nome do modelo passa de 80 caracteres.');
  return nome;
}

/** Confere a lista de etapas: de 1 a 6, sem repetir e sem o nome reservado "Questionário". */
export function conferirEtapas(brutas: readonly string[]): string[] {
  const nomes = brutas.map(limpar).filter(Boolean);
  if (nomes.length === 0) throw new ErroTalentos('Escolha ao menos uma etapa para o modelo.');
  if (nomes.length > MAXIMO_DE_ETAPAS) throw new ErroTalentos(`Um modelo tem no máximo ${MAXIMO_DE_ETAPAS} etapas (o processo fica longo demais para quem se candidata).`);
  for (const n of nomes) {
    if (n.length > 60) throw new ErroTalentos('O nome de uma etapa passa de 60 caracteres.');
    if (igual(n, ETAPA_QUESTIONARIO.nome)) throw new ErroTalentos('"Questionário" já é a primeira etapa de toda vaga; não precisa entrar no modelo.');
  }
  if (new Set(nomes.map((n) => n.toLocaleLowerCase('pt-BR'))).size !== nomes.length) throw new ErroTalentos('O modelo tem etapas repetidas.');
  return nomes;
}

export interface ModeloDaTela {
  id: string;
  versao: number;
  nome: string;
  ativo: boolean;
  etapas: string[];
  /** Usado por alguma vaga aberta: não pode ser alterado. */
  emUso: boolean;
}

export async function listarModelos(p: Planilhas, quem: Autorizador): Promise<ModeloDaTela[]> {
  exigir(quem);
  const [modelos, etapas, vagas] = await lerTabelas(p, [ModelosEtapas, EtapasDoModelo, Vagas] as const);
  const emUso = new Set(vagas.ativos().filter((v) => v.situacao === 'aberta' && v.modelo_etapas_id).map((v) => v.modelo_etapas_id));
  return modelos.todos().map((m) => ({
    id: m.id,
    versao: m.versao,
    nome: m.nome,
    ativo: m.ativo,
    etapas: etapas
      .ativos()
      .filter((e) => e.modelo_id === m.id)
      .sort((a, b) => Number(a.posicao) - Number(b.posicao))
      .map((e) => e.nome),
    emUso: emUso.has(m.id),
  }));
}

async function gravarEtapas(p: Planilhas, quem: Autorizador, modeloId: string, nomes: string[], agora: Date) {
  const [etapas] = await lerTabelas(p, [EtapasDoModelo] as const);
  const atuais = etapas.ativos().filter((e) => e.modelo_id === modeloId);
  for (const [i, nome] of nomes.entries()) {
    const posicao = i + 1;
    const existente = atuais.find((e) => Number(e.posicao) === posicao);
    if (!existente) {
      const nova = await inserir(p, EtapasDoModelo, { modelo_id: modeloId, posicao, nome }, autoriaDe(quem, agora));
      await auditar(p, quem, 'inclusao', 'EtapasDoModelo', nova.id, ['modelo_id', 'posicao', 'nome'], agora);
    } else if (existente.nome !== nome) {
      const r = await atualizar(p, EtapasDoModelo, existente.id, existente.versao, { nome }, autoriaDe(quem, agora));
      await auditar(p, quem, 'alteracao', 'EtapasDoModelo', existente.id, r.colunasAlteradas, agora);
    }
  }
  // Etapa que sobrou no fim da lista antiga é encerrada (fica guardada, libera a posição).
  for (const e of atuais.filter((x) => Number(x.posicao) > nomes.length)) {
    await atualizar(p, EtapasDoModelo, e.id, e.versao, { ativo: false }, autoriaDe(quem, agora));
    await auditar(p, quem, 'encerramento', 'EtapasDoModelo', e.id, ['ativo'], agora);
  }
}

export async function criarModelo(p: Planilhas, quem: Autorizador, dados: { nome: string; etapas: string[] }, opcoes: Opcoes = {}): Promise<{ id: string }> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const nome = nomeDoModelo(dados.nome);
  const etapas = conferirEtapas(dados.etapas);
  const [modelos] = await lerTabelas(p, [ModelosEtapas] as const);
  if (modelos.todos().some((m) => igual(m.nome, nome))) throw new ErroTalentos('Já existe um modelo com este nome (ele pode estar desativado).');
  const novo = await inserir(p, ModelosEtapas, { nome }, autoriaDe(quem, agora));
  await auditar(p, quem, 'inclusao', 'ModelosEtapas', novo.id, ['nome'], agora);
  await gravarEtapas(p, quem, novo.id, etapas, agora);
  return { id: novo.id };
}

async function modeloEmUso(p: Planilhas, id: string): Promise<boolean> {
  const [vagas] = await lerTabelas(p, [Vagas] as const);
  return vagas.ativos().some((v) => v.situacao === 'aberta' && v.modelo_etapas_id === id);
}

export async function editarModelo(p: Planilhas, quem: Autorizador, id: string, versao: number, dados: { nome: string; etapas: string[] }, opcoes: Opcoes = {}): Promise<void> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const nome = nomeDoModelo(dados.nome);
  const etapas = conferirEtapas(dados.etapas);
  const [modelos] = await lerTabelas(p, [ModelosEtapas] as const);
  if (!modelos.porId(id)) throw new ErroTalentos('Modelo não encontrado.');
  if (modelos.todos().some((m) => m.id !== id && igual(m.nome, nome))) throw new ErroTalentos('Já existe um modelo com este nome (ele pode estar desativado).');
  if (await modeloEmUso(p, id)) throw new ErroTalentos('Este modelo está em uma vaga aberta e não pode mudar. Use "Copiar para um modelo novo".');
  // A versão do modelo é conferida (e avança) a cada salvamento: duas pessoas editando ao mesmo tempo não se atropelam.
  const r = await atualizar(p, ModelosEtapas, id, versao, { nome }, autoriaDe(quem, agora));
  if (r.colunasAlteradas.length) await auditar(p, quem, 'alteracao', 'ModelosEtapas', id, r.colunasAlteradas, agora);
  await gravarEtapas(p, quem, id, etapas, agora);
}

export async function copiarModelo(p: Planilhas, quem: Autorizador, id: string, nomeNovo: string, opcoes: Opcoes = {}): Promise<{ id: string }> {
  exigir(quem);
  const modelos = await listarModelos(p, quem);
  const origem = modelos.find((m) => m.id === id);
  if (!origem) throw new ErroTalentos('Modelo não encontrado.');
  return criarModelo(p, quem, { nome: nomeNovo, etapas: origem.etapas }, opcoes);
}

export async function mudarSituacaoModelo(p: Planilhas, quem: Autorizador, id: string, versao: number, ativo: boolean, opcoes: Opcoes = {}): Promise<void> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const [modelos] = await lerTabelas(p, [ModelosEtapas] as const);
  const atual = modelos.porId(id);
  if (!atual) throw new ErroTalentos('Modelo não encontrado.');
  if (atual.ativo === ativo) throw new ErroTalentos(ativo ? 'Este modelo já está ativo.' : 'Este modelo já está desativado.');
  if (!ativo && (await modeloEmUso(p, id))) throw new ErroTalentos('Este modelo está em uma vaga aberta. Encerre a vaga antes de desativar.');
  await atualizar(p, ModelosEtapas, id, versao, { ativo }, autoriaDe(quem, agora));
  await auditar(p, quem, ativo ? 'alteracao' : 'encerramento', 'ModelosEtapas', id, ['ativo'], agora);
}

export { CATALOGO_DE_ETAPAS };
