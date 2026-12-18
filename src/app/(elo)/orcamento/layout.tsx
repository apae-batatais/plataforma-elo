import { redirect } from 'next/navigation';
import { manifesto } from '@/modulos/orcamento';
import { Parametros } from '@/modulos/orcamento/dados/tabelas';
import { ErroArmazenamento, ErroEstruturaAusente } from '@/nucleo/armazenamento/armazenamento';
import { lerTabelas } from '@/nucleo/dados/tabela';
import { menuDoUsuario } from '@/nucleo/modulos/registro';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { bloqueioDoPlano } from '../app-fora-do-plano';
import { ConfiguracaoInvalida } from '../configuracao-invalida';
import { usuarioLogado } from '@/plataforma/sessao';

export default async function LayoutOrcamento({ children }: { children: React.ReactNode }) {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  if (usuario.estruturaPendente) redirect('/admin/estrutura');
  const foraDoPlano = await bloqueioDoPlano('orcamento');
  if (foraDoPlano) return foraDoPlano;
  const [app] = menuDoUsuario([manifesto], usuario.autorizador.permissoes());
  if (!app) redirect('/');
  try {
    const { planilhas } = await obterAplicacao();
    // Confere numa leitura pequena se as planilhas existem e já têm as abas.
    await lerTabelas(planilhas, [Parametros] as const);
  } catch (erro) {
    if (erro instanceof ErroEstruturaAusente) {
      return (
        <ConfiguracaoInvalida
          titulo="Falta preparar as abas do Orçamento"
          mensagem={`${erro.message} A administração da plataforma faz isso em Administração › Atualização do Elo › Aplicar atualização.`}
        />
      );
    }
    if (erro instanceof ErroArmazenamento) return <ConfiguracaoInvalida titulo="O Orçamento ainda não tem as planilhas" mensagem={erro.message} />;
    throw erro;
  }
  return children;
}
