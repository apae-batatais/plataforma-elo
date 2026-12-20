/**
 * Quem está usando a plataforma agora (somente servidor).
 */
import 'server-only';
import { cookies } from 'next/headers';
import { carregarUsuario, type UsuarioCarregado } from '@/nucleo/sessao/carregar';
import { assinarSessao, DURACAO_SESSAO_HORAS, lerSessao, sessaoValeNa, tipoDaSessao } from '@/nucleo/sessao/token';
import { obterAplicacao } from './aplicacao';
import { COOKIE_SESSAO, configGeral, ErroInstituicao } from './instituicao';

export { COOKIE_SESSAO };

export type UsuarioLogado = UsuarioCarregado & { demonstracao: boolean };

export async function usuarioLogado(): Promise<UsuarioLogado | null> {
  // Produção sem sessão: ainda não há instituição (ADR-052); quem não entrou não é ninguém.
  const app = await obterAplicacao().catch((erro) => {
    if (erro instanceof ErroInstituicao && erro.motivo === 'sem_sessao') return null;
    throw erro;
  });
  if (!app) return null;
  const sessao = await lerSessao(app.config.segredoSessao, (await cookies()).get(COOKIE_SESSAO)?.value);
  if (!sessao || tipoDaSessao(sessao) !== 'colaborador' || !sessaoValeNa(sessao, app.instituicao.codigo, app.unica)) return null;
  const administradorInicial = app.config.modo === 'producao' && app.config.administradoresIniciais.includes(sessao.email);
  const usuario = await carregarUsuario(app.planilhas, { email: sessao.email, nome: sessao.nome }, { administradorInicial });
  return usuario ? { ...usuario, demonstracao: app.config.modo === 'demonstracao' } : null;
}

/** Abre a sessão na instituição `codigo` (a da requisição, quando não for informada). */
export async function iniciarSessao(email: string, nome: string, codigo?: string): Promise<void> {
  const inst = codigo ?? (await instituicaoAtualCodigo());
  (await cookies()).set(COOKIE_SESSAO, await assinarSessao(configGeral().segredoSessao, email, nome, inst), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: DURACAO_SESSAO_HORAS * 3600,
  });
}

export async function encerrarSessao(): Promise<void> {
  (await cookies()).delete(COOKIE_SESSAO);
}

async function instituicaoAtualCodigo(): Promise<string> {
  return (await obterAplicacao()).instituicao.codigo;
}
