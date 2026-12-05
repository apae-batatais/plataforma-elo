/**
 * Conta do candidato (ADR-041): cadastro, confirmação de e-mail, entrar, esqueci minha senha.
 * Senha só com hash; token só com resumo; resposta nunca diz qual dos dois (e-mail ou senha) errou.
 */
import { atualizar, inserir, lerTabelas, type Planilhas } from '@/nucleo/armazenamento/tabela';
import { registrarAuditoria } from '@/nucleo/auditoria/auditoria';
import type { EnviadorDeEmail } from '@/nucleo/email/email';
import { Candidatos, TokensCandidato } from '../dados/tabelas';
import { conferirSenha, emailConfere, ErroTalentos, LIMITES, normalizarEmail } from '../dominio/regras';
import { hashDaSenha, LimiteDeTentativas, novoToken, resumoDoToken, senhaConfere } from '../dominio/seguranca';
import { auditar, autoriaDe, mais, quemFez } from './base';

export class ErroNaoConfirmado extends ErroTalentos {
  constructor() {
    super('Confirme seu e-mail para entrar.');
  }
}
export class ErroEmailJaCadastrado extends ErroTalentos {
  constructor() {
    super('Este e-mail já tem cadastro.');
  }
}

export interface ContextoConta {
  /** Envio de e-mail da instituição; sem ele não há como confirmar a conta. */
  email: EnviadorDeEmail | null;
  /** Endereço da instituição (ex.: https://…), para montar os links dos e-mails. */
  enderecoBase: string;
  agora?: Date;
  limite?: LimiteDeTentativas;
}

export const limiteDeEntrada = new LimiteDeTentativas();

const INCORRETO = 'E-mail ou senha incorretos.';

async function emitirToken(p: Planilhas, candidatoId: string, tipo: 'confirmacao_email' | 'redefinir_senha', agora: Date) {
  const horas = tipo === 'confirmacao_email' ? LIMITES.confirmacaoHoras : LIMITES.redefinicaoHoras;
  const { token, resumo } = novoToken();
  const t = await inserir(
    p,
    TokensCandidato,
    { candidato_id: candidatoId, tipo, token_hash: resumo, expira_em: mais(agora, horas).toISOString() },
    autoriaDe(candidatoId, agora),
  );
  await auditar(p, candidatoId, 'inclusao', 'TokensCandidato', t.id, ['candidato_id', 'tipo', 'expira_em'], agora);
  return token;
}

/** Marca como usados os tokens ainda abertos do tipo (confirmar ou redefinir invalida os anteriores). */
async function invalidarAbertos(p: Planilhas, candidatoId: string, tipo: 'confirmacao_email' | 'redefinir_senha', agora: Date) {
  const [tokens] = await lerTabelas(p, [TokensCandidato] as const);
  for (const t of tokens.ativos().filter((x) => x.candidato_id === candidatoId && x.tipo === tipo && !x.usado_em)) {
    await atualizar(p, TokensCandidato, t.id, t.versao, { usado_em: agora.toISOString() }, autoriaDe(candidatoId, agora));
  }
}

async function enviar(ctx: ContextoConta, para: string, assunto: string, texto: string) {
  if (!ctx.email) throw new ErroTalentos('Esta instituição ainda não pode enviar e-mails. Tente mais tarde.');
  await ctx.email.enviar({ para: [para], assunto, texto });
}

const linkConfirmacao = (ctx: ContextoConta, token: string) => `${ctx.enderecoBase}/talentos/confirmar?codigo=${token}`;
const linkRedefinicao = (ctx: ContextoConta, token: string) => `${ctx.enderecoBase}/talentos/redefinir?codigo=${token}`;

async function enviarConfirmacao(ctx: ContextoConta, p: Planilhas, candidatoId: string, email: string, agora: Date) {
  const token = await emitirToken(p, candidatoId, 'confirmacao_email', agora);
  await enviar(
    ctx,
    email,
    'Confirme seu e-mail',
    `Para ativar sua conta, abra o link abaixo (vale por ${LIMITES.confirmacaoHoras} horas):\n\n${linkConfirmacao(ctx, token)}\n\nSe você não se cadastrou, ignore esta mensagem.`,
  );
}

export async function cadastrar(p: Planilhas, dados: { nome: string; email: string; senha: string }, ctx: ContextoConta): Promise<{ id: string }> {
  const agora = ctx.agora ?? new Date();
  const nome = dados.nome.trim();
  const email = normalizarEmail(dados.email);
  if (!nome) throw new ErroTalentos('Informe o seu nome.');
  if (nome.length > 120) throw new ErroTalentos('O nome é grande demais.');
  if (!emailConfere(email)) throw new ErroTalentos('Informe um e-mail válido.');
  const problema = conferirSenha(dados.senha);
  if (problema) throw new ErroTalentos(problema);
  if (!ctx.email) throw new ErroTalentos('Esta instituição ainda não pode enviar e-mails, então o cadastro está indisponível.');
  const [candidatos] = await lerTabelas(p, [Candidatos] as const);
  if (candidatos.todos().some((c) => c.email && normalizarEmail(c.email) === email)) throw new ErroEmailJaCadastrado();
  const c = await inserir(
    p,
    Candidatos,
    { nome, email, senha_hash: await hashDaSenha(dados.senha), confirmado: false, ultima_atividade_em: agora.toISOString() },
    { email: 'cadastro-publico', agora: () => agora },
  );
  await auditar(p, c.id, 'inclusao', 'Candidatos', c.id, ['nome', 'email', 'senha_hash', 'confirmado'], agora);
  await enviarConfirmacao(ctx, p, c.id, email, agora);
  return { id: c.id };
}

/** Usa o token de confirmação: a conta passa a poder entrar. Devolve `false` se o link não vale mais. */
export async function confirmarEmail(p: Planilhas, tokenTexto: string, agora = new Date()): Promise<boolean> {
  const resumo = resumoDoToken(tokenTexto);
  const [tokens, candidatos] = await lerTabelas(p, [TokensCandidato, Candidatos] as const);
  const t = tokens.ativos().find((x) => x.token_hash === resumo && x.tipo === 'confirmacao_email');
  if (!t || t.usado_em || t.expira_em < agora.toISOString()) return false;
  const c = candidatos.porId(t.candidato_id);
  if (!c || c.anonimizado_em) return false;
  const autoria = autoriaDe(c.id, agora);
  await atualizar(p, TokensCandidato, t.id, t.versao, { usado_em: agora.toISOString() }, autoria);
  if (!c.confirmado) {
    const r = await atualizar(p, Candidatos, c.id, c.versao, { confirmado: true, ultima_atividade_em: agora.toISOString() }, autoria);
    await auditar(p, c.id, 'alteracao', 'Candidatos', c.id, r.colunasAlteradas, agora);
  }
  return true;
}

/** Reenvia a confirmação. A resposta é sempre a mesma, exista o e-mail ou não. */
export async function reenviarConfirmacao(p: Planilhas, emailDigitado: string, ctx: ContextoConta): Promise<void> {
  const agora = ctx.agora ?? new Date();
  const email = normalizarEmail(emailDigitado);
  const [candidatos] = await lerTabelas(p, [Candidatos] as const);
  const c = candidatos.ativos().find((x) => x.email && normalizarEmail(x.email) === email && !x.confirmado && !x.anonimizado_em);
  if (!c) return;
  await invalidarAbertos(p, c.id, 'confirmacao_email', agora);
  await enviarConfirmacao(ctx, p, c.id, email, agora);
}

export async function entrar(p: Planilhas, dados: { email: string; senha: string }, ctx: Pick<ContextoConta, 'agora' | 'limite'> = {}): Promise<{ id: string; nome: string }> {
  const agora = ctx.agora ?? new Date();
  const limite = ctx.limite ?? limiteDeEntrada;
  const email = normalizarEmail(dados.email);
  if (limite.bloqueado(email, agora.getTime())) throw new ErroTalentos('Muitas tentativas. Espere alguns minutos e tente de novo.');
  const [candidatos] = await lerTabelas(p, [Candidatos] as const);
  const c = candidatos.ativos().find((x) => x.email && normalizarEmail(x.email) === email && !x.anonimizado_em) ?? null;
  const confere = await senhaConfere(dados.senha, c?.senha_hash ?? null);
  if (!c || !confere) {
    limite.falhou(email, agora.getTime());
    throw new ErroTalentos(INCORRETO);
  }
  if (!c.confirmado) throw new ErroNaoConfirmado();
  limite.acertou(email);
  const r = await atualizar(p, Candidatos, c.id, c.versao, { ultima_atividade_em: agora.toISOString() }, autoriaDe(c.id, agora));
  await registrarAuditoria(p, { usuario: quemFez(c.id), acao: 'entrada', entidade: 'Candidatos', registroId: c.id, detalhes: { colunas: r.colunasAlteradas } }, agora);
  return { id: c.id, nome: c.nome };
}

/** Esqueci minha senha: resposta sempre igual; só conta confirmada recebe o link. */
export async function pedirRedefinicao(p: Planilhas, emailDigitado: string, ctx: ContextoConta): Promise<void> {
  const agora = ctx.agora ?? new Date();
  const email = normalizarEmail(emailDigitado);
  const [candidatos] = await lerTabelas(p, [Candidatos] as const);
  const c = candidatos.ativos().find((x) => x.email && normalizarEmail(x.email) === email && x.confirmado && !x.anonimizado_em);
  if (!c) return;
  const token = await emitirToken(p, c.id, 'redefinir_senha', agora);
  await enviar(
    ctx,
    email,
    'Redefinir a senha',
    `Para criar uma nova senha, abra o link abaixo (vale por ${LIMITES.redefinicaoHoras} horas):\n\n${linkRedefinicao(ctx, token)}\n\nSe você não pediu, ignore esta mensagem: sua senha continua a mesma.`,
  );
}

/** Troca a senha pelo token. Invalida os outros links de redefinição do mesmo candidato. */
export async function redefinirSenha(p: Planilhas, tokenTexto: string, novaSenha: string, agora = new Date()): Promise<boolean> {
  const problema = conferirSenha(novaSenha);
  if (problema) throw new ErroTalentos(problema);
  const resumo = resumoDoToken(tokenTexto);
  const [tokens, candidatos] = await lerTabelas(p, [TokensCandidato, Candidatos] as const);
  const t = tokens.ativos().find((x) => x.token_hash === resumo && x.tipo === 'redefinir_senha');
  if (!t || t.usado_em || t.expira_em < agora.toISOString()) return false;
  const c = candidatos.porId(t.candidato_id);
  if (!c || c.anonimizado_em) return false;
  const autoria = autoriaDe(c.id, agora);
  await atualizar(p, TokensCandidato, t.id, t.versao, { usado_em: agora.toISOString() }, autoria);
  await invalidarAbertos(p, c.id, 'redefinir_senha', agora);
  const r = await atualizar(p, Candidatos, c.id, c.versao, { senha_hash: await hashDaSenha(novaSenha), ultima_atividade_em: agora.toISOString() }, autoria);
  await auditar(p, c.id, 'alteracao', 'Candidatos', c.id, r.colunasAlteradas, agora);
  return true;
}

/** O candidato da sessão ainda existe, confirmou o e-mail e não foi anonimizado? (usado pela plataforma a cada requisição) */
export async function candidatoDaSessao(p: Planilhas, candidatoId: string): Promise<{ id: string; nome: string } | null> {
  const [candidatos] = await lerTabelas(p, [Candidatos] as const);
  const c = candidatos.porId(candidatoId);
  return c && c.ativo && c.confirmado && !c.anonimizado_em ? { id: c.id, nome: c.nome } : null;
}

