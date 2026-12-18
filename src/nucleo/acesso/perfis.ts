/**
 * Perfis de acesso editáveis (ADR-049).
 *
 * Só quem tem "core.perfis.gerenciar" (global) lista, cria, edita e encerra perfis.
 * Grava em `Perfis` e `PerfilPermissoes` com auditoria (só colunas). Nada é apagado:
 * permissão retirada é linha encerrada; recolocar reativa a mesma linha.
 */
import { atualizar, atualizarVarios, inserir, inserirVarios, lerTabelas, type Dados, type Entrada } from '@/nucleo/dados/tabela';
import { registrarAuditoria } from '@/nucleo/auditoria/auditoria';
import { Atribuicoes, PerfilPermissoes, Perfis } from '@/nucleo/estrutura/tabelas';
import { PERFIS_INICIAIS } from '@/nucleo/estrutura/dados-iniciais';
import { ErroPermissao, type Autorizador } from './autorizador';
import { ErroValidacao } from './gestao';
import {
  CADASTROS_DO_NUCLEO, encadearNiveis, niveisConsistentes, PERMISSAO_GERENCIAR_PERFIS, TODAS_AS_PERMISSOES_DE_NIVEL,
} from './permissoes';

const ADMINISTRADOR = 'administrador_plataforma';

/** Permissões que a tela edita: os níveis dos cadastros, vínculos com serviço e a edição de perfis. */
export const PERMISSOES_EDITAVEIS: readonly string[] = [...TODAS_AS_PERMISSOES_DE_NIVEL, 'core.vinculos.editar', PERMISSAO_GERENCIAR_PERFIS];

/** Do Administrador, estas nunca saem (trava contra bloqueio). */
const TRAVADAS_DO_ADMINISTRADOR: readonly string[] = [
  ...CADASTROS_DO_NUCLEO.filter((c) => c === 'acessos').flatMap((c) => ['ler', 'escrever', 'excluir'].map((n) => `core.${c}.${n}`)),
  PERMISSAO_GERENCIAR_PERFIS,
];

function exigir(quem: Autorizador) {
  if (!quem.temPermissao(PERMISSAO_GERENCIAR_PERFIS)) throw new ErroPermissao();
}

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '');
const chaveNome = (t: string) => semAcento(t).trim().toLowerCase().replace(/\s+/g, ' ');

export function codigoDoNome(nome: string): string {
  return semAcento(nome).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

export interface ResumoDePerfil {
  codigo: string;
  nome: string;
  descricao: string | null;
  fixo: boolean;
  ativo: boolean;
  versao: number;
  /** Pessoas com atribuição vigente deste perfil. */
  emUso: number;
}

const hoje = () => new Date().toISOString().slice(0, 10);

async function ler(p: Dados) {
  const [perfis, permissoes, atribuicoes] = await lerTabelas(p, [Perfis, PerfilPermissoes, Atribuicoes] as const);
  return { perfis, permissoes, atribuicoes };
}

function usuariosDe(atribuicoes: { ativos(): { perfil: string; usuario_email: string; inicio: string | null; fim: string | null }[] }, codigo: string) {
  const h = hoje();
  return new Set(atribuicoes.ativos().filter((a) => a.perfil === codigo && (!a.inicio || a.inicio <= h) && (!a.fim || a.fim >= h)).map((a) => a.usuario_email));
}

export async function listarPerfis(p: Dados, quem: Autorizador, fixosDosModulos: readonly string[] = []): Promise<ResumoDePerfil[]> {
  exigir(quem);
  const { perfis, atribuicoes } = await ler(p);
  const fixos = new Set([...PERFIS_INICIAIS.map((x) => x.codigo), ...fixosDosModulos]);
  return perfis
    .todos()
    .map((x) => ({ codigo: x.codigo, nome: x.nome, descricao: x.descricao, fixo: fixos.has(x.codigo), ativo: x.ativo, versao: x.versao, emUso: usuariosDe(atribuicoes, x.codigo).size }))
    .sort((a, b) => Number(b.fixo) - Number(a.fixo) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export interface PerfilAberto extends ResumoDePerfil {
  /** Permissões editáveis marcadas. */
  marcadas: string[];
  /** Demais permissões (apps etc.), só para consulta. */
  outras: string[];
}

export async function abrirPerfil(p: Dados, quem: Autorizador, codigo: string, fixosDosModulos: readonly string[] = []): Promise<PerfilAberto> {
  exigir(quem);
  const { perfis, permissoes, atribuicoes } = await ler(p);
  const perfil = perfis.todos().find((x) => x.codigo === codigo);
  if (!perfil) throw new ErroValidacao('Perfil não encontrado.');
  const todas = permissoes.ativos().filter((x) => x.perfil === codigo).map((x) => x.permissao);
  const editaveis = new Set(PERMISSOES_EDITAVEIS);
  return {
    codigo, nome: perfil.nome, descricao: perfil.descricao, ativo: perfil.ativo, versao: perfil.versao,
    fixo: PERFIS_INICIAIS.some((x) => x.codigo === codigo) || fixosDosModulos.includes(codigo),
    emUso: usuariosDe(atribuicoes, codigo).size,
    marcadas: todas.filter((x) => editaveis.has(x)).sort(),
    outras: todas.filter((x) => !editaveis.has(x)).sort(),
  };
}

function validarDados(dados: { nome: string; descricao?: string | null; permissoes: readonly string[] }) {
  const nome = dados.nome.trim().replace(/\s+/g, ' ');
  if (nome.length < 2 || nome.length > 60) throw new ErroValidacao('O nome do perfil deve ter de 2 a 60 caracteres.');
  const editaveis = new Set(PERMISSOES_EDITAVEIS);
  if (dados.permissoes.some((x) => !editaveis.has(x))) throw new ErroValidacao('Há uma permissão que esta tela não edita.');
  if (!niveisConsistentes(dados.permissoes)) throw new ErroValidacao('Para “Encerrar e reativar” é preciso também “Cadastrar e editar”, e para este é preciso “Ver”.');
  return { nome, descricao: dados.descricao?.trim() || null };
}

/** Permissões que dão poder sobre os acessos: quem concede só dá o que tem (trava contra escalada). */
const DE_PODER_SOBRE_ACESSOS = (x: string) => x === PERMISSAO_GERENCIAR_PERFIS || x.startsWith('core.acessos.');

/**
 * Quem concede só dá o que tem, em toda a instituição, para as permissões de poder sobre acessos.
 * As demais (ex.: Pessoas) o Administrador concede mesmo sem tê-las: ele não vê atendidos, mas monta perfis para quem vê.
 */
function travaDeEscalada(quem: Autorizador, novas: readonly string[], codigoDoPerfil: string | null) {
  if (novas.length === 0) return;
  if (codigoDoPerfil && novas.some(DE_PODER_SOBRE_ACESSOS) && quem.perfisEmUso().includes(codigoDoPerfil)) {
    throw new ErroPermissao('Você não pode dar novas permissões a um perfil que você mesmo usa.');
  }
  const faltam = novas.filter((x) => DE_PODER_SOBRE_ACESSOS(x) && !quem.temPermissao(x));
  if (faltam.length) throw new ErroPermissao('Você não pode dar a um perfil uma permissão que você mesmo não tem.');
}

export async function criarPerfil(
  p: Dados,
  quem: Autorizador,
  dados: { nome: string; descricao?: string | null; permissoes: readonly string[] },
): Promise<string> {
  exigir(quem);
  const { nome, descricao } = validarDados(dados);
  const permissoes = [...new Set(dados.permissoes)];
  if (permissoes.length === 0) throw new ErroValidacao('Marque ao menos uma permissão para salvar o perfil.');
  const { perfis } = await ler(p);
  if (perfis.todos().some((x) => chaveNome(x.nome) === chaveNome(nome))) throw new ErroValidacao('Já existe um perfil com este nome.');
  const base = codigoDoNome(nome) || 'perfil';
  const usados = new Set(perfis.todos().map((x) => x.codigo));
  let codigo = base;
  for (let i = 2; usados.has(codigo); i++) codigo = `${base}_${i}`;
  travaDeEscalada(quem, permissoes, null);

  const autoria = { email: quem.email };
  const criado = await inserir(p, Perfis, { codigo, nome, descricao }, autoria);
  const [tabela] = await lerTabelas(p, [PerfilPermissoes] as const);
  await inserirVarios(p, tabela, permissoes.map((permissao) => ({ perfil: codigo, permissao })) as Entrada<typeof PerfilPermissoes.esquema>[], autoria);
  await registrarAuditoria(p, { usuario: quem.email, acao: 'inclusao', entidade: 'Perfis', registroId: criado.id, detalhes: { colunas: ['codigo', 'nome', 'descricao'] } });
  await registrarAuditoria(p, { usuario: quem.email, acao: 'inclusao', entidade: 'PerfilPermissoes', registroId: criado.id, detalhes: { colunas: ['perfil', 'permissao'], quantidade: permissoes.length } });
  return codigo;
}

export async function salvarPerfil(
  p: Dados,
  quem: Autorizador,
  codigo: string,
  versao: number,
  dados: { nome: string; descricao?: string | null; permissoes: readonly string[] },
): Promise<void> {
  exigir(quem);
  const { nome, descricao } = validarDados(dados);
  const { perfis, permissoes, atribuicoes } = await ler(p);
  const perfil = perfis.todos().find((x) => x.codigo === codigo);
  if (!perfil) throw new ErroValidacao('Perfil não encontrado.');
  if (chaveNomeEmUso(perfis.todos(), nome, codigo)) throw new ErroValidacao('Já existe um perfil com este nome.');

  const editaveis = new Set(PERMISSOES_EDITAVEIS);
  const linhas = permissoes.todos().filter((x) => x.perfil === codigo);
  const atuais = new Set(linhas.filter((x) => x.ativo).map((x) => x.permissao));
  const desejadas = new Set(dados.permissoes);
  const novas = [...desejadas].filter((x) => !atuais.has(x));
  const retiradas = [...atuais].filter((x) => editaveis.has(x) && !desejadas.has(x));
  const ficam = [...atuais].filter((x) => !editaveis.has(x)).length + desejadas.size;
  if (ficam === 0) throw new ErroValidacao('Marque ao menos uma permissão para salvar o perfil.');
  if (codigo === ADMINISTRADOR && retiradas.some((x) => TRAVADAS_DO_ADMINISTRADOR.includes(x))) {
    throw new ErroValidacao('O Administrador da plataforma não pode perder o acesso a Acessos nem a edição de perfis.');
  }
  travaDeEscalada(quem, novas, codigo);

  const autoria = { email: quem.email };
  const colunas: string[] = [];
  if (nome !== perfil.nome) colunas.push('nome');
  if (descricao !== (perfil.descricao ?? null)) colunas.push('descricao');
  // A versão lida vale para o perfil mesmo quando só as permissões mudam (detecta quem salvou antes).
  await atualizar(p, Perfis, perfil.id, versao, { nome, descricao }, autoria);
  if (colunas.length) await registrarAuditoria(p, { usuario: quem.email, acao: 'alteracao', entidade: 'Perfis', registroId: perfil.id, detalhes: { colunas } });

  const reativar = novas.map((x) => linhas.find((l) => l.permissao === x && !l.ativo)).filter((l): l is NonNullable<typeof l> => Boolean(l));
  const criar = novas.filter((x) => !reativar.some((l) => l.permissao === x));
  const encerrar = linhas.filter((l) => l.ativo && retiradas.includes(l.permissao));
  if (reativar.length) await atualizarVarios(p, PerfilPermissoes, reativar.map((l) => ({ id: l.id, versao: l.versao, mudancas: { ativo: true } })), autoria);
  if (encerrar.length) await atualizarVarios(p, PerfilPermissoes, encerrar.map((l) => ({ id: l.id, versao: l.versao, mudancas: { ativo: false } })), autoria);
  if (criar.length) {
    const [tabela] = await lerTabelas(p, [PerfilPermissoes] as const);
    await inserirVarios(p, tabela, criar.map((permissao) => ({ perfil: codigo, permissao })) as Entrada<typeof PerfilPermissoes.esquema>[], autoria);
  }
  if (novas.length || retiradas.length) {
    await registrarAuditoria(p, {
      usuario: quem.email, acao: 'alteracao', entidade: 'PerfilPermissoes', registroId: perfil.id,
      detalhes: { colunas: ['permissao'], marcadas: novas.length, retiradas: retiradas.length, pessoasAfetadas: usuariosDe(atribuicoes, codigo).size },
    });
  }
}

function chaveNomeEmUso(perfis: { codigo: string; nome: string }[], nome: string, exceto: string) {
  return perfis.some((x) => x.codigo !== exceto && chaveNome(x.nome) === chaveNome(nome));
}

export async function encerrarPerfil(p: Dados, quem: Autorizador, codigo: string, versao: number, fixosDosModulos: readonly string[] = []): Promise<void> {
  exigir(quem);
  const { perfis, atribuicoes } = await ler(p);
  const perfil = perfis.todos().find((x) => x.codigo === codigo);
  if (!perfil) throw new ErroValidacao('Perfil não encontrado.');
  if (PERFIS_INICIAIS.some((x) => x.codigo === codigo) || fixosDosModulos.includes(codigo)) throw new ErroValidacao('Perfil fixo não pode ser encerrado.');
  if (usuariosDe(atribuicoes, codigo).size > 0) throw new ErroValidacao('Há pessoas usando este perfil. Encerre as atribuições antes.');
  await atualizar(p, Perfis, perfil.id, versao, { ativo: false }, { email: quem.email });
  await registrarAuditoria(p, { usuario: quem.email, acao: 'encerramento', entidade: 'Perfis', registroId: perfil.id, detalhes: { colunas: ['ativo'] } });
}

export async function reativarPerfil(p: Dados, quem: Autorizador, codigo: string, versao: number): Promise<void> {
  exigir(quem);
  const { perfis } = await ler(p);
  const perfil = perfis.todos().find((x) => x.codigo === codigo);
  if (!perfil) throw new ErroValidacao('Perfil não encontrado.');
  await atualizar(p, Perfis, perfil.id, versao, { ativo: true }, { email: quem.email });
  await registrarAuditoria(p, { usuario: quem.email, acao: 'alteracao', entidade: 'Perfis', registroId: perfil.id, detalhes: { colunas: ['ativo'] } });
}

export { encadearNiveis };
