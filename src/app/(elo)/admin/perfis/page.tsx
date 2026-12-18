import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { listarPerfis } from '@/nucleo/acesso/perfis';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { fixosDosModulos } from '@/plataforma/perfis-fixos';
import { usuarioLogado } from '@/plataforma/sessao';
import { LinkBotao, pequeno } from '@/ui/botao';
import { FormularioConfirmado } from '@/ui/confirmar';
import { IconeMais } from '@/ui/icones';
import { CabecalhoPagina, EstadoVazio, Etiqueta, tabela } from '@/ui/pagina';
import { acaoReativarPerfil } from './acoes';

export const metadata: Metadata = { title: 'Perfis de acesso' };

export default async function PerfisDeAcesso() {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  if (usuario.estruturaPendente) redirect('/admin/estrutura');
  if (!usuario.autorizador.temPermissao('core.perfis.gerenciar')) redirect('/');
  const app = await obterAplicacao();
  const todos = await listarPerfis(app.planilhas, usuario.autorizador, fixosDosModulos());
  const ativos = todos.filter((x) => x.ativo);
  const encerrados = todos.filter((x) => !x.ativo);
  const semCriados = !todos.some((x) => !x.fixo);

  return (
    <div>
      <CabecalhoPagina
        trilha={[{ rotulo: 'Início', href: '/' }, { rotulo: 'Administração' }, { rotulo: 'Perfis de acesso' }]}
        titulo="Perfis de acesso"
        descricao="O perfil diz o que cada pessoa pode ver e fazer. Crie perfis novos ou ajuste os que já existem; para dar um perfil a alguém, use Acessos."
        acoes={
          <LinkBotao href="/admin/perfis/editor" className={pequeno}>
            <IconeMais tamanho={16} /> Novo perfil
          </LinkBotao>
        }
      />
      {semCriados && (
        <div className="mb-6">
          <EstadoVazio titulo="Você ainda não criou perfis.">Os perfis fixos podem ser ajustados abaixo.</EstadoVazio>
        </div>
      )}
      <div className={tabela.moldura}>
        <table className={tabela.tabela}>
          <caption className="sr-only">Perfis de acesso</caption>
          <thead className={tabela.cabeca}>
            <tr>
              <th scope="col" className={tabela.th}>Perfil</th>
              <th scope="col" className={tabela.th}>O que é</th>
              <th scope="col" className={tabela.th}>Tipo</th>
              <th scope="col" className={`${tabela.th} ${tabela.numero}`}>Pessoas que usam</th>
            </tr>
          </thead>
          <tbody>
            {ativos.map((x) => (
              <tr key={x.codigo} className={tabela.linha}>
                <td className={tabela.td}>
                  <Link href={`/admin/perfis/editor?perfil=${x.codigo}`} className="font-semibold text-destaque hover:underline">{x.nome}</Link>
                </td>
                <td className={tabela.td}>{x.descricao ?? '—'}</td>
                <td className={tabela.td}><Etiqueta tipo={x.fixo ? 'neutro' : 'info'}>{x.fixo ? 'Fixo' : 'Criado por você'}</Etiqueta></td>
                <td className={`${tabela.td} ${tabela.numero}`}>{x.emUso}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {encerrados.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-lg font-semibold">Perfis encerrados</h2>
          <ul className="space-y-2">
            {encerrados.map((x) => (
              <li key={x.codigo} className="flex items-center justify-between gap-3 rounded-cartao border border-borda bg-superficie px-4 py-2">
                <span>{x.nome}</span>
                <FormularioConfirmado
                  acao={acaoReativarPerfil}
                  campos={{ codigo: x.codigo, versao: x.versao }}
                  rotulo="Reativar"
                  titulo={`Reativar ${x.nome}?`}
                  mensagem="O perfil volta a poder ser dado a alguém."
                  confirmar="Reativar"
                  variante="secundario"
                  perigoso={false}
                  pequeno
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
