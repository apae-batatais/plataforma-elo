import { redirect } from 'next/navigation';
import { manifesto } from '@/modulos/talentos';
import { menuDoUsuario } from '@/nucleo/modulos/registro';
import { usuarioLogado } from '@/plataforma/sessao';
import { bloqueioDoPlano } from '../app-fora-do-plano';

/** Talentos (ADR-054): login, estrutura pendente, app fora do plano (ADR-048) e acesso. Cada tela confere a própria permissão. */
export default async function LayoutTalentos({ children }: { children: React.ReactNode }) {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  if (usuario.estruturaPendente) redirect('/admin/estrutura');
  const foraDoPlano = await bloqueioDoPlano('talentos');
  if (foraDoPlano) return foraDoPlano;
  const [app] = menuDoUsuario([manifesto], usuario.autorizador.permissoes());
  if (!app) redirect('/');
  return children;
}
