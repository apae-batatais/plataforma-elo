import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { abrirPerfil } from '@/nucleo/acesso/perfis';
import { ErroValidacao } from '@/nucleo/acesso/gestao';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { fixosDosModulos } from '@/plataforma/perfis-fixos';
import { usuarioLogado } from '@/plataforma/sessao';
import { Aviso } from '@/ui/aviso';
import { FormularioConfirmado } from '@/ui/confirmar';
import { CabecalhoPagina } from '@/ui/pagina';
import { acaoEncerrarPerfil, acaoSalvarPerfil } from '../acoes';
import { EditorDePerfil, type LinhaDeCadastro } from './editor';

export const metadata: Metadata = { title: 'Perfil de acesso' };

const LINHAS: LinhaDeCadastro[] = [
  { chave: 'pessoas', nome: 'Pessoas', dica: 'Ver pessoas; cadastrar, corrigir e importar; encerrar o papel de uma pessoa.', extra: { permissao: 'core.vinculos.editar', rotulo: 'Vincular pessoas a serviços' } },
  { chave: 'servicos', nome: 'Serviços', dica: 'Ver a lista e a ficha; cadastrar e editar; encerrar e reativar um serviço.' },
  { chave: 'acessos', nome: 'Acessos', dica: 'Ver quem tem acesso; dar acesso e atribuir perfil; desativar acesso e encerrar atribuição.' },
  { chave: 'areas', nome: 'Áreas', dica: 'Ver; cadastrar e editar; encerrar e reativar uma área.' },
  { chave: 'unidades', nome: 'Unidades', dica: 'Ver; cadastrar e editar; encerrar e reativar. A tela de unidades ainda não existe: o que você marcar aqui vale quando ela chegar.' },
];

export default async function EditorPagina({ searchParams }: { searchParams: Promise<{ perfil?: string }> }) {
  const { perfil: codigo } = await searchParams;
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  if (usuario.estruturaPendente) redirect('/admin/estrutura');
  if (!usuario.autorizador.temPermissao('core.perfis.gerenciar')) redirect('/');
  const app = await obterAplicacao();
  let aberto: Awaited<ReturnType<typeof abrirPerfil>> | null = null;
  if (codigo) {
    try {
      aberto = await abrirPerfil(app.planilhas, usuario.autorizador, codigo, fixosDosModulos());
    } catch (e) {
      if (e instanceof ErroValidacao) redirect(`/admin/perfis?erro=${encodeURIComponent(e.message)}`);
      throw e;
    }
  }

  return (
    <div>
      <CabecalhoPagina
        trilha={[{ rotulo: 'Início', href: '/' }, { rotulo: 'Administração' }, { rotulo: 'Perfis de acesso', href: '/admin/perfis' }, { rotulo: aberto ? aberto.nome : 'Novo perfil' }]}
        titulo={aberto ? aberto.nome : 'Novo perfil'}
        descricao="Marque o que quem usa este perfil pode fazer. A mudança vale já na próxima ação de cada pessoa."
      />
      <EditorDePerfil
        key={aberto ? `${aberto.codigo}-${aberto.versao}` : 'novo'}
        acao={acaoSalvarPerfil}
        codigo={aberto?.codigo ?? null}
        versao={aberto?.versao ?? 0}
        nomeInicial={aberto?.nome ?? ''}
        descricaoInicial={aberto?.descricao ?? ''}
        marcadasIniciais={aberto?.marcadas ?? []}
        emUso={aberto?.emUso ?? 0}
        linhas={LINHAS}
        fixo={aberto?.fixo ?? false}
      />
      {aberto && aberto.outras.length > 0 && (
        <div className="mt-8">
          <details className="rounded-cartao border border-borda bg-superficie p-4">
            <summary className="cursor-pointer font-semibold">Outras permissões (apps e demais)</summary>
            <div className="mt-3"><Aviso tipo="info">A edição dos apps ainda não está aqui. Estas permissões só para consulta continuam valendo.</Aviso></div>
            <ul className="mt-3 list-disc pl-6 text-sm text-texto-suave">
              {aberto.outras.map((x) => <li key={x}><code>{x}</code></li>)}
            </ul>
          </details>
        </div>
      )}
      {aberto && !aberto.fixo && aberto.ativo && (
        <div className="mt-8">
          <FormularioConfirmado
            acao={acaoEncerrarPerfil}
            campos={{ codigo: aberto.codigo, versao: aberto.versao }}
            rotulo="Encerrar perfil"
            titulo="Encerrar este perfil?"
            mensagem="Só é possível se ninguém usa o perfil. Nada é apagado: dá para reativar depois."
            confirmar="Encerrar perfil"
          />
        </div>
      )}
    </div>
  );
}
