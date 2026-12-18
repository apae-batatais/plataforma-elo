import { redirect } from 'next/navigation';
import { manifesto } from '@/modulos/requisicoes';
import { TiposRequisicao } from '@/modulos/requisicoes/dados/tabelas';
import { ErroArmazenamento, ErroEstruturaAusente } from '@/nucleo/armazenamento/armazenamento';
import { lerTabelas } from '@/nucleo/dados/tabela';
import { menuDoUsuario } from '@/nucleo/modulos/registro';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { usuarioLogado } from '@/plataforma/sessao';
import { bloqueioDoPlano } from '../app-fora-do-plano';
import { ConfiguracaoInvalida } from '../configuracao-invalida';

export default async function LayoutRequisicoes({ children }: { children: React.ReactNode }) {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  if (usuario.estruturaPendente) redirect('/admin/estrutura');
  const foraDoPlano = await bloqueioDoPlano('requisicoes');
  if (foraDoPlano) return foraDoPlano;
  const [app] = menuDoUsuario([manifesto], usuario.autorizador.permissoes());
  if (!app) redirect('/');
  try {
    const { planilhas } = await obterAplicacao();
    await lerTabelas(planilhas, [TiposRequisicao] as const);
  } catch (erro) {
    // Aba ou coluna nova de uma versão publicada: falta aplicar a atualização.
    if (erro instanceof ErroEstruturaAusente || (erro instanceof ErroArmazenamento && /sem as colunas/.test(erro.message))) {
      return (
        <ConfiguracaoInvalida
          titulo="Falta preparar as abas das Requisições"
          mensagem={`${erro.message} A administração faz isso em Aplicar atualização (na área da rede ou em Administração › Atualização do Elo).`}
        />
      );
    }
    if (erro instanceof ErroArmazenamento) {
      return (
        <ConfiguracaoInvalida
          titulo="As Requisições ainda não têm planilha"
          mensagem={`${erro.message} Crie uma planilha em branco no Drive da instituição, compartilhe com a conta de serviço e informe o ID no cadastro da instituição na rede (campo Requisições).`}
        />
      );
    }
    throw erro;
  }
  return children;
}
