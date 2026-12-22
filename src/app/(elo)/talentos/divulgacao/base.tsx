import { redirect } from 'next/navigation';
import { PERMISSAO_DIVULGACAO } from '@/modulos/talentos/aplicacao/divulgacao';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { usuarioLogado } from '@/plataforma/sessao';
import { talentosDisponivel } from '@/plataforma/talentos';

export async function entrarEmDivulgacao() {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  if (!usuario.autorizador.temPermissao(PERMISSAO_DIVULGACAO)) redirect('/');
  const app = await obterAplicacao();
  return { usuario, app, disponivel: talentosDisponivel(app) };
}
