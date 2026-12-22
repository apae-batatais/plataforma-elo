'use server';

import { redirect } from 'next/navigation';
import { cadastrar, confirmarEmail, entrar, ErroEmailJaCadastrado, ErroNaoConfirmado, pedirRedefinicao, redefinirSenha, reenviarConfirmacao } from '@/modulos/talentos/aplicacao/conta';
import { candidatar, responderQuestionario } from '@/modulos/talentos/aplicacao/candidatura';
import { salvarMeuCurriculo } from '@/modulos/talentos/aplicacao/curriculo';
import { organizarComAgente, type EntradaDoCandidato } from '@/modulos/talentos/aplicacao/agente';
import type { RespostaDoAssistente } from '@/modulos/talentos/telas/assistente-do-curriculo';
import { exigirCandidato } from '@/modulos/talentos/aplicacao/base';
import { ErroAcessoCandidato, ErroTalentos, type ExperienciaEntrada, type FormacaoEntrada } from '@/modulos/talentos/dominio/regras';
import { ErroConflito } from '@/nucleo/dados/tabela';
import { agenteDoTalentos, aplicacaoDoTalentos, candidatoLogado, encerrarSessaoCandidato, enderecoDaInstituicao, iniciarSessaoCandidato, rotasDoTalentos } from '@/plataforma/talentos';

const texto = (f: FormData, c: string) => String(f.get(c) ?? '');
/** Redireciona para uma rota pública do Talentos, mantendo o `/i/<código>` de quem entrou por ele (ADR-052). */
async function irPara(caminho: string): Promise<never> {
  return redirect((await rotasDoTalentos())(caminho));
}
const para = async (caminho: string, chave: 'erro' | 'ok', mensagem: string, extra = ''): Promise<never> =>
  irPara(`${caminho}?${chave}=${encodeURIComponent(mensagem)}${extra}`);

async function aplicacao() {
  const app = await aplicacaoDoTalentos();
  if (!app) throw await irPara('/talentos-vagas');
  return app;
}

async function contexto() {
  const app = await aplicacao();
  return { app, ctx: { email: app.email, enderecoBase: await enderecoDaInstituicao(app.instituicao.codigo) } };
}

export async function acaoCadastrar(f: FormData) {
  const { app, ctx } = await contexto();
  // Campo escondido que gente não vê e robô preenche: finge que deu certo, sem criar nada.
  if (texto(f, 'site')) throw await irPara('/talentos-vagas/cadastro?enviado=1');
  try {
    await cadastrar(app.planilhas, { nome: texto(f, 'nome'), email: texto(f, 'email'), senha: texto(f, 'senha') }, ctx);
  } catch (e) {
    if (e instanceof ErroEmailJaCadastrado) throw await para('/talentos-vagas/cadastro', 'erro', 'Este e-mail já tem cadastro. Entre ou peça uma nova senha.', '&ja=1');
    if (e instanceof ErroTalentos) throw await para('/talentos-vagas/cadastro', 'erro', e.message);
    throw e;
  }
  throw await irPara('/talentos-vagas/cadastro?enviado=1');
}

export async function acaoConfirmar(f: FormData) {
  const app = await aplicacao();
  const ok = await confirmarEmail(app.planilhas, texto(f, 'codigo'));
  if (!ok) throw await para('/talentos-vagas/entrar', 'erro', 'Este link de confirmação não vale mais. Peça um novo na tela de entrar.', '&reenviar=1');
  throw await para('/talentos-vagas/entrar', 'ok', 'E-mail confirmado. Agora é só entrar.');
}

export async function acaoReenviar(f: FormData) {
  const { app, ctx } = await contexto();
  try {
    await reenviarConfirmacao(app.planilhas, texto(f, 'email'), ctx);
  } catch (e) {
    if (e instanceof ErroTalentos) throw await para('/talentos-vagas/entrar', 'erro', e.message);
    throw e;
  }
  throw await para('/talentos-vagas/entrar', 'ok', 'Se esse e-mail tem uma conta ainda não confirmada, enviamos um novo link.');
}

export async function acaoEntrar(f: FormData) {
  const app = await aplicacao();
  try {
    const c = await entrar(app.planilhas, { email: texto(f, 'email'), senha: texto(f, 'senha') });
    await iniciarSessaoCandidato(app, c.id, c.nome);
  } catch (e) {
    if (e instanceof ErroNaoConfirmado) throw await para('/talentos-vagas/entrar', 'erro', e.message, '&reenviar=1');
    if (e instanceof ErroTalentos) throw await para('/talentos-vagas/entrar', 'erro', e.message);
    throw e;
  }
  throw await irPara('/talentos-vagas/curriculo');
}

export async function acaoSair() {
  await encerrarSessaoCandidato();
  throw await irPara('/talentos-vagas/entrar');
}

export async function acaoEsqueci(f: FormData) {
  const { app, ctx } = await contexto();
  try {
    await pedirRedefinicao(app.planilhas, texto(f, 'email'), ctx);
  } catch (e) {
    if (e instanceof ErroTalentos) throw await para('/talentos-vagas/esqueci', 'erro', e.message);
    throw e;
  }
  throw await para('/talentos-vagas/esqueci', 'ok', 'Se esse e-mail tem conta, enviamos um link para criar uma nova senha.');
}

export async function acaoRedefinir(f: FormData) {
  const app = await aplicacao();
  const codigo = texto(f, 'codigo');
  try {
    if (!(await redefinirSenha(app.planilhas, codigo, texto(f, 'senha')))) throw await para('/talentos-vagas/esqueci', 'erro', 'Este link não vale mais. Peça um novo.');
  } catch (e) {
    if (e instanceof ErroTalentos) throw await para('/talentos-vagas/redefinir', 'erro', e.message, `&codigo=${encodeURIComponent(codigo)}`);
    throw e;
  }
  throw await para('/talentos-vagas/entrar', 'ok', 'Senha trocada. Entre com a nova senha.');
}

const lista = (f: FormData, c: string) => f.getAll(c).map(String);

export async function acaoSalvarCurriculo(f: FormData) {
  const app = await aplicacao();
  const c = await candidatoLogado();
  if (!c) throw await irPara('/talentos-vagas/entrar');
  const remover = new Set(lista(f, 'f_remover'));
  const removerX = new Set(lista(f, 'x_remover'));
  const formacoes: FormacaoEntrada[] = [];
  lista(f, 'f_id').forEach((id, i) => {
    if (remover.has(String(i))) return;
    const e = { id: id || undefined, curso: lista(f, 'f_curso')[i] ?? '', instituicao_ensino: lista(f, 'f_escola')[i] ?? '', nivel: (lista(f, 'f_nivel')[i] ?? '') as FormacaoEntrada['nivel'], situacao: (lista(f, 'f_situacao')[i] ?? '') as FormacaoEntrada['situacao'], inicio: lista(f, 'f_inicio')[i] || null, fim: lista(f, 'f_fim')[i] || null };
    // Linha nova sem curso é a linha em branco do formulário: não conta.
    if (!e.id && !e.curso.trim()) return;
    formacoes.push(e);
  });
  const experiencias: ExperienciaEntrada[] = [];
  lista(f, 'x_id').forEach((id, i) => {
    if (removerX.has(String(i))) return;
    const e = { id: id || undefined, empresa: lista(f, 'x_empresa')[i] ?? '', cargo: lista(f, 'x_cargo')[i] ?? '', atividades: lista(f, 'x_atividades')[i] ?? '', inicio: lista(f, 'x_inicio')[i] || null, fim: lista(f, 'x_fim')[i] || null };
    if (!e.id && !e.empresa.trim() && !e.cargo.trim()) return;
    experiencias.push(e);
  });
  try {
    await salvarMeuCurriculo(
      app.planilhas,
      { tipo: 'candidato', candidatoId: exigirCandidato({ tipo: 'candidato', candidatoId: c.id }).candidatoId },
      { versao: texto(f, 'versao') ? Number(texto(f, 'versao')) : null, resumo: texto(f, 'resumo'), telefone: texto(f, 'telefone'), cidade: texto(f, 'cidade'), formacoes, experiencias },
    );
  } catch (e) {
    if (e instanceof ErroConflito || e instanceof ErroTalentos || e instanceof ErroAcessoCandidato) throw await para('/talentos-vagas/curriculo', 'erro', e.message);
    throw e;
  }
  throw await para('/talentos-vagas/curriculo', 'ok', 'Currículo salvo.');
}

/** Candidatar-se: sem login, vai para "Entrar"; depois da candidatura, vai direto ao questionário. */
export async function acaoCandidatar(f: FormData) {
  const app = await aplicacao();
  const c = await candidatoLogado();
  if (!c) throw await irPara('/talentos-vagas/entrar');
  let id: string;
  try {
    ({ id } = await candidatar(app.planilhas, { tipo: 'candidato', candidatoId: c.id }, texto(f, 'vaga_id')));
  } catch (e) {
    if (e instanceof ErroTalentos || e instanceof ErroAcessoCandidato) throw await para('/talentos-vagas/vagas', 'erro', e.message);
    throw e;
  }
  throw await irPara(`/talentos-vagas/candidaturas/${id}`);
}

export async function acaoResponderQuestionario(f: FormData) {
  const app = await aplicacao();
  const c = await candidatoLogado();
  if (!c) throw await irPara('/talentos-vagas/entrar');
  const id = texto(f, 'candidatura_id');
  const respostas = f.getAll('pergunta_id').map((perguntaId) => ({ perguntaId: String(perguntaId), valor: Number(f.get(`resposta_${perguntaId}`)) }));
  try {
    await responderQuestionario(app.planilhas, { tipo: 'candidato', candidatoId: c.id }, id, respostas);
  } catch (e) {
    if (e instanceof ErroTalentos || e instanceof ErroAcessoCandidato) throw await para(`/talentos-vagas/candidaturas/${id}`, 'erro', e.message);
    throw e;
  }
  throw await para('/talentos-vagas/candidaturas', 'ok', 'Questionário enviado. A instituição acompanha a sua candidatura daqui para frente.');
}

/** Agente de preenchimento (T4): devolve um rascunho para o formulário; não grava nada. */
export async function acaoOrganizarCurriculo(f: FormData): Promise<RespostaDoAssistente> {
  const app = await aplicacao();
  const c = await candidatoLogado();
  if (!c) throw await irPara('/talentos-vagas/entrar');
  const arquivo = f.get('arquivo');
  try {
    const entrada: EntradaDoCandidato =
      arquivo instanceof File && arquivo.size > 0 ? { arquivo: { mime: arquivo.type, dados: new Uint8Array(await arquivo.arrayBuffer()) } } : { texto: texto(f, 'texto') };
    return await organizarComAgente(app.planilhas, { tipo: 'candidato', candidatoId: c.id }, agenteDoTalentos(app), entrada);
  } catch (e) {
    if (e instanceof ErroTalentos || e instanceof ErroAcessoCandidato) return { ok: false, aviso: e.message };
    throw e;
  }
}
