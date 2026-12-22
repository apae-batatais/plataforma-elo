import { redirect } from 'next/navigation';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { usuarioLogado } from '@/plataforma/sessao';
import { talentosDisponivel } from '@/plataforma/talentos';
import { PERMISSAO_CARGOS } from '@/modulos/talentos/aplicacao/gestao';

/** Quem está logado, a aplicação e se o Talentos já existe nesta instituição (só com banco criado). */
export async function entrarEmCargos() {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  if (!usuario.autorizador.temPermissao(PERMISSAO_CARGOS)) redirect('/');
  const app = await obterAplicacao();
  return { usuario, app, disponivel: talentosDisponivel(app) };
}
