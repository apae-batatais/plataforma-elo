import { redirect } from 'next/navigation';
import { PERMISSAO_AVANCAR, PERMISSAO_VAGAS, PERMISSAO_VER_TODAS } from '@/modulos/talentos/aplicacao/processo';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { usuarioLogado } from '@/plataforma/sessao';
import { talentosDisponivel } from '@/plataforma/talentos';

/** RH/Diretoria (todas as vagas) ou coordenação (só as da própria área ou serviço). */
export async function entrarEmVagas() {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  const q = usuario.autorizador;
  if (!q.temPermissao(PERMISSAO_VAGAS) && !q.temPermissao(PERMISSAO_VER_TODAS) && !q.temPermissaoAlgumEscopo(PERMISSAO_AVANCAR)) redirect('/');
  const app = await obterAplicacao();
  return { usuario, app, disponivel: talentosDisponivel(app), podeGerenciar: q.temPermissao(PERMISSAO_VAGAS) };
}
