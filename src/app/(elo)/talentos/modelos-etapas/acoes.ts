'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ErroPermissao } from '@/nucleo/acesso/autorizador';
import { ErroConflito } from '@/nucleo/dados/tabela';
import { copiarModelo, criarModelo, editarModelo, mudarSituacaoModelo } from '@/modulos/talentos/aplicacao/modelos';
import { ErroTalentos } from '@/modulos/talentos/dominio/regras';
import type { ResultadoAcao } from '@/ui/formulario-com-erro';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { usuarioLogado } from '@/plataforma/sessao';
import { talentosDisponivel } from '@/plataforma/talentos';

const texto = (f: FormData, campo: string) => String(f.get(campo) ?? '').trim();
const numero = (f: FormData, campo: string) => Number(texto(f, campo));
const LISTA = '/talentos/modelos-etapas';
const comMensagem = (chave: 'ok', mensagem: string) => `${LISTA}?${chave}=${encodeURIComponent(mensagem)}`;
/** As etapas vêm em campos `etapa_1` a `etapa_6` (vazio = sem etapa), na ordem em que aparecem. */
const etapasDe = (f: FormData) => [1, 2, 3, 4, 5, 6, 7].map((n) => texto(f, `etapa_${n}`)).filter(Boolean);

async function executar(sucesso: string, agir: (c: { quem: NonNullable<Awaited<ReturnType<typeof usuarioLogado>>>['autorizador']; app: Awaited<ReturnType<typeof obterAplicacao>> }) => Promise<unknown>): Promise<ResultadoAcao> {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  const app = await obterAplicacao();
  if (!talentosDisponivel(app)) redirect(LISTA);
  try {
    await agir({ quem: usuario.autorizador, app });
  } catch (erro) {
    if (erro instanceof ErroConflito) return { erro: 'O modelo mudou enquanto você editava. Confira e tente de novo.' };
    if (erro instanceof ErroTalentos || erro instanceof ErroPermissao) return { erro: erro.message };
    throw erro;
  }
  revalidatePath(LISTA, 'layout');
  redirect(comMensagem('ok', sucesso));
}

export async function acaoCriarModelo(f: FormData) {
  return executar('Modelo cadastrado.', ({ app, quem }) => criarModelo(app.planilhas, quem, { nome: texto(f, 'nome'), etapas: etapasDe(f) }));
}
export async function acaoEditarModelo(f: FormData) {
  return executar('Modelo atualizado.', ({ app, quem }) => editarModelo(app.planilhas, quem, texto(f, 'id'), numero(f, 'versao'), { nome: texto(f, 'nome'), etapas: etapasDe(f) }));
}
export async function acaoCopiarModelo(f: FormData) {
  return executar('Cópia criada. Edite a cópia como precisar.', ({ app, quem }) => copiarModelo(app.planilhas, quem, texto(f, 'id'), texto(f, 'nome_novo')));
}
export async function acaoDesativarModelo(f: FormData) {
  return executar('Modelo desativado.', ({ app, quem }) => mudarSituacaoModelo(app.planilhas, quem, texto(f, 'id'), numero(f, 'versao'), false));
}
export async function acaoReativarModelo(f: FormData) {
  return executar('Modelo reativado.', ({ app, quem }) => mudarSituacaoModelo(app.planilhas, quem, texto(f, 'id'), numero(f, 'versao'), true));
}
