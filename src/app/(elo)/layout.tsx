import type { Metadata } from 'next';
import { ScriptTema } from '@/ui/tema-script';
import { situacaoDaEstrutura } from '@/plataforma/estrutura';
import { configGeral, ErroInstituicao, instituicaoAtual } from '@/plataforma/instituicao';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { ErroArmazenamento } from '@/nucleo/armazenamento/armazenamento';
import { ErroBancoAusente, ErroBancoDesatualizado } from '@/nucleo/banco/banco';
import { ErroConfiguracao } from '@/nucleo/config';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { navegacaoDoUsuario } from '@/plataforma/navegacao';
import { usuarioLogado } from '@/plataforma/sessao';
import { Casca } from '@/ui/casca';
import { Notificacao } from '@/ui/notificacao';
import { Aviso } from '@/ui/aviso';
import { planoDaInstituicaoAtual } from '@/plataforma/rede';
import { avisoDoPlano, tituloDoAvisoDoPlano } from '@/nucleo/rede/cobranca';
import { desligadosPorPlano } from '@/plataforma/apps-liberados';
import { alertasDoMenu } from '@/plataforma/alertas';
import { temMaisDeUmaInstituicao } from '@/plataforma/entrada';
import { sair } from './acoes-sessao';
import { ConfiguracaoInvalida } from './configuracao-invalida';
import '../globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const nome = await instituicaoAtual()
    .then((i) => i.nome)
    .catch(() => null);
  return {
    title: { default: nome ? `Elo · ${nome}` : 'Elo', template: '%s · Elo' },
    description: nome ? `Elo: a plataforma de gestão da ${nome}` : 'Elo: plataforma de gestão',
  };
}

export const dynamic = 'force-dynamic';

/** Sem sessão em produção, só a entrada abre (o middleware marca o caminho). */
async function caminhoPublicoSemSessao(): Promise<boolean> {
  const caminho = (await headers()).get('x-elo-caminho') ?? '';
  return caminho === '/entrar' || caminho.startsWith('/entrar/');
}

function Documento({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <ScriptTema />
        {children}
      </body>
    </html>
  );
}

const faixaDemonstracao = (
  <div className="border-b border-aviso/30 bg-aviso-fundo px-4 py-2 text-center text-sm font-semibold text-aviso print:hidden" role="status">
    Demonstração<span className="hidden sm:inline">: todos os dados são fictícios e as alterações podem ser perdidas</span>
    <span className="sm:hidden"> com dados fictícios</span>.
  </div>
);

/** Faixa de aviso do vencimento, só para a Administração da plataforma da instituição (sem valores). */
async function faixaDoPlano(codigo: string, administra: boolean) {
  if (!administra) return null;
  const plano = await planoDaInstituicaoAtual(configGeral(), codigo).catch(() => null);
  const texto = plano ? avisoDoPlano(plano.situacao, plano.vencimento) : null;
  return texto && plano ? (
    <div className="mb-4 print:hidden">
      <Aviso tipo="atencao" titulo={tituloDoAvisoDoPlano(plano.situacao)}>
        {texto}
      </Aviso>
    </div>
  ) : null;
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  let app, usuario;
  try {
    configGeral();
    [app, usuario] = await Promise.all([obterAplicacao(), usuarioLogado()]);
  } catch (erro) {
    const problema = (mensagem: string, titulo?: string) => (
      <Documento>
        <main className="mx-auto max-w-5xl px-4 py-12">
          <ConfiguracaoInvalida mensagem={mensagem} titulo={titulo} />
        </main>
      </Documento>
    );
    if (erro instanceof ErroConfiguracao) return problema(erro.message);
    if (erro instanceof ErroInstituicao && erro.motivo === 'sem_sessao') {
      // Produção sem sessão (ADR-052): só a entrada e a escolha de instituição existem; o resto manda entrar.
      if (!(await caminhoPublicoSemSessao())) redirect('/entrar');
      return <Documento>{children}</Documento>;
    }
    if (erro instanceof ErroInstituicao) {
      return problema(
        erro.motivo === 'desconhecida'
          ? `${erro.message} Se a sua instituição está chegando ao Elo agora, o cadastro é ativado pela Administração da rede.`
          : erro.motivo === 'preparacao'
            ? `${erro.message} A Administração da rede ativa o acesso assim que o banco e a configuração inicial estiverem conferidos.`
            : erro.porPagamento
              ? 'O acesso está suspenso por falta de pagamento. Os dados continuam guardados; ao regularizar, o acesso volta sozinho. Fale com a Administração da rede.'
              : `${erro.message} Fale com a Administração da rede.`,
        { desconhecida: 'Instituição não cadastrada', preparacao: 'Instituição em preparação', suspensa: 'Acesso suspenso', sem_sessao: '' }[erro.motivo],
      );
    }
    if (erro instanceof ErroBancoDesatualizado) return problema(erro.message, 'O Elo está sendo atualizado');
    if (erro instanceof ErroBancoAusente) return problema(erro.message, 'Banco ainda não criado');
    if (erro instanceof ErroArmazenamento) return problema(erro.message, 'A plataforma não conseguiu acessar o banco');
    throw erro;
  }
  const demonstracao = app.config.modo === 'demonstracao';
  // Só quem pode preparar a estrutura recebe o aviso de atualização pendente.
  const estruturaDesatualizada =
    !!usuario && !usuario.estruturaPendente && usuario.autorizador.temPermissao('core.organizacao.gerenciar') && Boolean((await situacaoDaEstrutura())?.desatualizada);

  if (!usuario) {
    return (
      <Documento>
        {demonstracao && faixaDemonstracao}
        {children}
      </Documento>
    );
  }

  return (
    <Documento>
      <Casca
        grupos={navegacaoDoUsuario(usuario.autorizador, usuario.estruturaPendente, { estruturaDesatualizada, comRede: !!configGeral().rede, desligados: desligadosPorPlano(app.instituicao.appsLiberados), alertasApps: usuario.estruturaPendente ? {} : await alertasDoMenu(usuario.autorizador) })}
        usuario={{ nome: usuario.nome, email: usuario.email, perfis: usuario.perfis.map((p) => p.nome) }}
        sair={sair}
        faixa={demonstracao ? faixaDemonstracao : undefined}
        instituicao={app.instituicao.nome}
        comBusca={!usuario.estruturaPendente}
        podeTrocarInstituicao={await temMaisDeUmaInstituicao(usuario.email)}
      >
        {await faixaDoPlano(app.instituicao.codigo, usuario.autorizador.temPermissao('core.organizacao.gerenciar'))}
        <Suspense>
          <Notificacao />
        </Suspense>
        {children}
      </Casca>
    </Documento>
  );
}
