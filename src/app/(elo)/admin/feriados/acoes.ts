'use server';

import { redirect } from 'next/navigation';
import { ErroPermissao } from '@/nucleo/acesso/autorizador';
import { ErroValidacao } from '@/nucleo/acesso/gestao';
import { ErroConflito } from '@/nucleo/dados/tabela';
import { incluirFeriado, incluirFeriadosNacionais, tirarFeriado } from '@/nucleo/feriados/feriados';
import type { ResultadoAcao } from '@/ui/formulario-com-erro';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { usuarioLogado } from '@/plataforma/sessao';

const texto = (f: FormData, campo: string) => String(f.get(campo) ?? '').trim();

/** Executa o caso de uso e volta para a tela com a confirmação; se a regra recusa, devolve o erro ao formulário (que mantém o que foi digitado). */
async function executar(_f: FormData, sucesso: (r: never) => string, agir: (ctx: { app: Awaited<ReturnType<typeof obterAplicacao>>; quem: NonNullable<Awaited<ReturnType<typeof usuarioLogado>>>['autorizador'] }) => Promise<unknown>): Promise<ResultadoAcao> {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  if (!usuario.autorizador.temPermissao('core.feriados.gerenciar')) redirect('/');
  const app = await obterAplicacao();
  let sucessoTexto: string;
  try {
    const r = await agir({ app, quem: usuario.autorizador });
    sucessoTexto = sucesso(r as never);
  } catch (erro) {
    if (erro instanceof ErroConflito) return { erro: 'A lista mudou enquanto você editava. Confira e tente de novo.' };
    if (erro instanceof ErroValidacao || erro instanceof ErroPermissao) return { erro: erro.message };
    throw erro;
  }
  redirect(`/admin/feriados?ok=${encodeURIComponent(sucessoTexto)}`);
}

export async function acaoIncluirFeriado(f: FormData) {
  return executar(f, () => 'Feriado incluído.', ({ app, quem }) => incluirFeriado(app.planilhas, quem, { data: texto(f, 'data'), nome: texto(f, 'nome') }));
}

export async function acaoIncluirFeriadosNacionais(f: FormData) {
  const ano = Number(texto(f, 'ano'));
  return executar(
    f,
    (n) => ((n as number) ? `${n} feriados de ${ano} incluídos.` : `Os feriados nacionais de ${ano} já estavam todos cadastrados.`),
    ({ app, quem }) => incluirFeriadosNacionais(app.planilhas, quem, ano),
  );
}

export async function acaoTirarFeriado(f: FormData) {
  return executar(f, () => 'Feriado tirado da lista.', ({ app, quem }) => tirarFeriado(app.planilhas, quem, texto(f, 'id'), Number(texto(f, 'versao'))));
}
