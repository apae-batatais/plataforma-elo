/**
 * Registro central de acessos (ADR-052): em quais instituições um e-mail pode TENTAR entrar.
 * É só um índice de descoberta; quem decide o acesso, o perfil e o escopo é a tabela de usuários da própria instituição.
 *
 * - Só o sistema lê e grava (a Administração da rede vê apenas contagens, nunca e-mails).
 * - Nada é apagado: acesso encerrado fica `ativo = FALSE`.
 * - A auditoria guarda colunas, nunca valores (e-mails não vão para ela).
 */
import { atualizar, inserir, lerTabela, type Dados } from '@/nucleo/dados/tabela';
import { registrarAuditoria } from '@/nucleo/auditoria/auditoria';
import type { Instituicao } from '@/nucleo/config';
import { Acessos } from './tabelas';

export type OrigemAcesso = 'cadastro' | 'administrador_inicial';

const normalizar = (e: string) => e.trim().toLowerCase();

/** Registra (ou mantém) a ligação e-mail → instituição. Repetir não duplica. */
export async function registrarAcesso(p: Dados, autor: string, email: string, instituicao: string, origem: OrigemAcesso): Promise<void> {
  const e = normalizar(email);
  const existente = (await lerTabela(p, Acessos)).ativos().find((a) => a.email === e && a.instituicao === instituicao);
  if (existente) return;
  const novo = await inserir(p, Acessos, { email: e, instituicao, origem }, { email: autor });
  await registrarAuditoria(p, { usuario: autor, acao: 'inclusao', entidade: 'Acessos', registroId: novo.id, detalhes: { colunas: ['email', 'instituicao', 'origem'] } });
}

/** Encerra a ligação (se existir). Com `origem`, só encerra a registrada por aquela origem. */
export async function encerrarAcesso(p: Dados, autor: string, email: string, instituicao: string, origem?: OrigemAcesso): Promise<void> {
  const e = normalizar(email);
  const alvo = (await lerTabela(p, Acessos)).ativos().find((a) => a.email === e && a.instituicao === instituicao && (!origem || a.origem === origem));
  if (!alvo) return;
  await atualizar(p, Acessos, alvo.id, alvo.versao, { ativo: false }, { email: autor });
  await registrarAuditoria(p, { usuario: autor, acao: 'encerramento', entidade: 'Acessos', registroId: alvo.id, detalhes: { colunas: ['ativo'] } });
}

/** Os e-mails dos administradores iniciais da instituição passam a ser exatamente `emails`: inclui os novos, encerra quem saiu. */
export async function sincronizarAdministradoresIniciais(p: Dados, quem: { email: string }, instituicao: string, emails: readonly string[]): Promise<void> {
  const desejados = new Set(emails.map(normalizar).filter(Boolean));
  const atuais = (await lerTabela(p, Acessos)).ativos().filter((a) => a.instituicao === instituicao && a.origem === 'administrador_inicial');
  for (const e of desejados) await registrarAcesso(p, quem.email, e, instituicao, 'administrador_inicial');
  for (const a of atuais) if (!desejados.has(a.email)) await encerrarAcesso(p, quem.email, a.email, instituicao, 'administrador_inicial');
}

/**
 * Regra 2 (ADR-052): instituições ativas em que o e-mail pode tentar entrar.
 * (a) "Entrada pelo domínio" ligada, domínio do e-mail = da instituição **e** `hd` do Google igual a ele; ou
 * (b) existe linha ativa no registro. Ordenadas por nome.
 */
export async function instituicoesPossiveis(
  p: Dados,
  instituicoes: readonly Instituicao[],
  email: string,
  hd: string | undefined,
  situacoes: readonly Instituicao['situacao'][] = ['ativa'],
): Promise<Instituicao[]> {
  const e = normalizar(email);
  const dominioDoEmail = e.split('@')[1] ?? '';
  const registradas = new Set((await lerTabela(p, Acessos)).ativos().filter((a) => a.email === e).map((a) => a.instituicao));
  return instituicoes
    .filter((i) => situacoes.includes(i.situacao))
    .filter((i) => registradas.has(i.codigo) || (i.entradaPorDominio !== false && !!i.dominio && dominioDoEmail === i.dominio && hd?.toLowerCase() === i.dominio))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** Só contagens por instituição (a Administração da rede não vê e-mails). */
export async function contagemDeAcessos(p: Dados): Promise<Map<string, number>> {
  const n = new Map<string, number>();
  for (const a of (await lerTabela(p, Acessos)).ativos()) n.set(a.instituicao, (n.get(a.instituicao) ?? 0) + 1);
  return n;
}
