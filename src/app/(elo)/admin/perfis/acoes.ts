'use server';

import { redirect } from 'next/navigation';
import { ErroPermissao } from '@/nucleo/acesso/autorizador';
import { ErroValidacao } from '@/nucleo/acesso/gestao';
import { criarPerfil, encerrarPerfil, reativarPerfil, salvarPerfil } from '@/nucleo/acesso/perfis';
import { ErroConflito } from '@/nucleo/dados/tabela';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { fixosDosModulos } from '@/plataforma/perfis-fixos';
import { usuarioLogado } from '@/plataforma/sessao';

export interface EstadoDoEditor {
  erro?: string;
}

const MSG_CONFLITO = 'Outra pessoa alterou este perfil. Recarregue e refaça a mudança.';

async function contexto() {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  return { usuario, app: await obterAplicacao() };
}

function mensagem(erro: unknown): string {
  if (erro instanceof ErroConflito) return MSG_CONFLITO;
  if (erro instanceof ErroValidacao || erro instanceof ErroPermissao) return erro.message;
  throw erro;
}

/** Cria ou salva um perfil. Em erro devolve a mensagem e a tela mantém o que foi digitado. */
export async function acaoSalvarPerfil(_anterior: EstadoDoEditor, f: FormData): Promise<EstadoDoEditor> {
  const { usuario, app } = await contexto();
  const codigo = String(f.get('codigo') ?? '');
  const dados = {
    nome: String(f.get('nome') ?? ''),
    descricao: String(f.get('descricao') ?? ''),
    permissoes: f.getAll('permissao').map(String),
  };
  try {
    if (codigo) await salvarPerfil(app.planilhas, usuario.autorizador, codigo, Number(f.get('versao')), dados);
    else await criarPerfil(app.planilhas, usuario.autorizador, dados);
  } catch (erro) {
    return { erro: mensagem(erro) };
  }
  redirect(`/admin/perfis?ok=${encodeURIComponent('Perfil salvo.')}`);
}

async function simples(sucesso: string, acao: (ctx: Awaited<ReturnType<typeof contexto>>) => Promise<void>) {
  const ctx = await contexto();
  let destino = `/admin/perfis?ok=${encodeURIComponent(sucesso)}`;
  try {
    await acao(ctx);
  } catch (erro) {
    destino = `/admin/perfis?erro=${encodeURIComponent(mensagem(erro))}`;
  }
  redirect(destino);
}

export async function acaoEncerrarPerfil(f: FormData) {
  await simples('Perfil encerrado.', ({ usuario, app }) =>
    encerrarPerfil(app.planilhas, usuario.autorizador, String(f.get('codigo')), Number(f.get('versao')), fixosDosModulos()),
  );
}

export async function acaoReativarPerfil(f: FormData) {
  await simples('Perfil reativado.', ({ usuario, app }) => reativarPerfil(app.planilhas, usuario.autorizador, String(f.get('codigo')), Number(f.get('versao'))));
}
