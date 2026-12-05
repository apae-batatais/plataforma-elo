import { redirect } from 'next/navigation';
import { PERMISSAO_MODELOS } from '@/modulos/talentos/aplicacao/processo';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { usuarioLogado } from '@/plataforma/sessao';
import { talentosDisponivel } from '@/plataforma/talentos';

export async function entrarEmModelos() {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  if (!usuario.autorizador.temPermissao(PERMISSAO_MODELOS)) redirect('/');
  const app = await obterAplicacao();
  return { usuario, app, disponivel: talentosDisponivel(app) };
}
