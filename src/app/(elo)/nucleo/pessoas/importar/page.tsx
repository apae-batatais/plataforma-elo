import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { podeCadastrarPessoa } from '@/nucleo/pessoas/gravacao';
import { MAXIMO_PESSOAS } from '@/nucleo/pessoas/importacao';
import { usuarioLogado } from '@/plataforma/sessao';
import { CabecalhoPagina } from '@/ui/pagina';
import { acaoAnalisarPessoas, acaoImportarPessoas, acaoLerArquivoDePessoas } from './acoes';
import { ImportarPessoas } from './importar-pessoas';

export const metadata: Metadata = { title: 'Importar pessoas por planilha' };

export default async function ImportarPessoasPagina() {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  if (!podeCadastrarPessoa(usuario.autorizador)) redirect(`/nucleo/pessoas?erro=${encodeURIComponent('Você não tem permissão para esta ação.')}`);
  return (
    <div className="max-w-4xl">
      <CabecalhoPagina
        trilha={[{ rotulo: 'Início', href: '/' }, { rotulo: 'Pessoas', href: '/nucleo/pessoas' }, { rotulo: 'Importar planilha' }]}
        titulo="Importar pessoas por planilha"
        descricao="Envie um arquivo .xlsx com uma linha por pessoa. Papel e serviço você define depois, em cada pessoa."
      />
      <ImportarPessoas lerArquivo={acaoLerArquivoDePessoas} analisar={acaoAnalisarPessoas} importar={acaoImportarPessoas} maximo={MAXIMO_PESSOAS} />
    </div>
  );
}
