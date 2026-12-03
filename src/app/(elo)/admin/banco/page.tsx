import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { conferenciaDoCodigo, PERMISSAO_CONFERIR_BANCO } from '@/nucleo/banco/conferir-conexao';
import { regiaoDosBancos } from '@/plataforma/bancos';
import { usuarioLogado } from '@/plataforma/sessao';
import { Aviso } from '@/ui/aviso';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { CabecalhoPagina, Secao } from '@/ui/pagina';
import { conferirConexaoAgora } from './acoes';

export const metadata: Metadata = { title: 'Conexão com o banco' };

const formatarHora = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(iso));

export default async function ConexaoComOBanco({ searchParams }: { searchParams: Promise<{ resultado?: string; hora?: string }> }) {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  if (!usuario.autorizador.temPermissao(PERMISSAO_CONFERIR_BANCO)) redirect('/');
  if (usuario.estruturaPendente) redirect('/admin/estrutura');
  const { resultado, hora } = await searchParams;
  const c = conferenciaDoCodigo(resultado, hora, regiaoDosBancos());

  return (
    <div className="max-w-3xl space-y-6">
      <CabecalhoPagina
        trilha={[{ rotulo: 'Início', href: '/' }, { rotulo: 'Administração' }, { rotulo: 'Conexão com o banco' }]}
        titulo="Conferir conexão com o banco"
        descricao="Testa a chave do Neon e o banco desta instituição. Não lê nem grava dados: só confere se a ligação está certa. Pode ser feito quantas vezes for preciso."
      />

      <Secao titulo="Conferir agora" descricao="Leva alguns segundos. A conferência fica registrada na auditoria, sem nenhum dado do banco.">
        <form action={conferirConexaoAgora}>
          <BotaoEnviar enviando="Conferindo…">Conferir conexão</BotaoEnviar>
        </form>
      </Secao>

      {c?.resultado === 'funcionando' && (
        <Aviso tipo="sucesso" titulo="Funcionando">
          A chave do Neon e o banco desta instituição responderam. Região do banco: <strong>{c.regiao}</strong>. Conferido em {formatarHora(c.hora)}.
        </Aviso>
      )}
      {c?.resultado === 'chave_funcionando' && (
        <Aviso tipo="sucesso" titulo="Funcionando: a chave do Neon foi aceita">
          Esta instituição ainda não tem banco criado, então só a chave foi testada. A Administração da rede cria o banco em <strong>Criar banco</strong>.
          Conferido em {formatarHora(c.hora)}.
        </Aviso>
      )}
      {c?.resultado === 'erro' && (
        <Aviso tipo="erro" titulo="A conexão não está funcionando">
          <p>{c.mensagem}</p>
          <p className="mt-1">
            <strong>O que fazer:</strong> {c.oQueFazer}
          </p>
          <p className="mt-1 text-sm">Conferido em {formatarHora(c.hora)}.</p>
        </Aviso>
      )}
    </div>
  );
}
