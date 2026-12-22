'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ErroPermissao } from '@/nucleo/acesso/autorizador';
import { ErroConflito } from '@/nucleo/dados/tabela';
import {
  criarCaracteristica,
  criarCargo,
  criarPergunta,
  definirNivelEsperado,
  editarCargo,
  editarPergunta,
  mudarSituacaoCaracteristica,
  mudarSituacaoCargo,
  mudarSituacaoPergunta,
  retirarCaracteristicaDoCargo,
} from '@/modulos/talentos/aplicacao/gestao';
import { ErroTalentos } from '@/modulos/talentos/dominio/regras';
import type { ResultadoAcao } from '@/ui/formulario-com-erro';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { usuarioLogado } from '@/plataforma/sessao';
import { talentosDisponivel } from '@/plataforma/talentos';

const texto = (f: FormData, campo: string) => String(f.get(campo) ?? '').trim();
const numero = (f: FormData, campo: string) => Number(texto(f, campo));
const comMensagem = (pagina: string, chave: 'ok' | 'erro', mensagem: string) => `${pagina}${pagina.includes('?') ? '&' : '?'}${chave}=${encodeURIComponent(mensagem)}`;

type Contexto = { quem: NonNullable<Awaited<ReturnType<typeof usuarioLogado>>>['autorizador']; app: Awaited<ReturnType<typeof obterAplicacao>> };

/** Executa o caso de uso e volta para a página com a mensagem no endereço (a notificação lê ?ok= e ?erro=). */
async function executar(destino: string, sucesso: string, agir: (c: Contexto) => Promise<unknown>): Promise<ResultadoAcao> {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  const app = await obterAplicacao();
  if (!talentosDisponivel(app)) redirect('/talentos/cargos');
  try {
    await agir({ quem: usuario.autorizador, app });
  } catch (erro) {
    if (erro instanceof ErroConflito) return { erro: 'A lista mudou enquanto você editava. Confira e tente de novo.' };
    if (erro instanceof ErroTalentos || erro instanceof ErroPermissao) return { erro: erro.message };
    throw erro;
  }
  revalidatePath('/talentos/cargos', 'layout');
  redirect(comMensagem(destino, 'ok', sucesso));
}

const LISTA = '/talentos/cargos';
const CATALOGO = '/talentos/cargos/caracteristicas';

export async function acaoCriarCargo(f: FormData) {
  return executar(LISTA, 'Cargo cadastrado.', ({ app, quem }) => criarCargo(app.planilhas, quem, { nome: texto(f, 'nome'), descricao: texto(f, 'descricao') }));
}

export async function acaoEditarCargo(f: FormData) {
  const id = texto(f, 'id');
  return executar(`${LISTA}/${id}`, 'Cargo atualizado.', ({ app, quem }) =>
    editarCargo(app.planilhas, quem, id, numero(f, 'versao'), { nome: texto(f, 'nome'), descricao: texto(f, 'descricao') }),
  );
}

export async function acaoDesativarCargo(f: FormData) {
  return executar(LISTA, 'Cargo desativado.', ({ app, quem }) => mudarSituacaoCargo(app.planilhas, quem, texto(f, 'id'), numero(f, 'versao'), false));
}

export async function acaoReativarCargo(f: FormData) {
  return executar(LISTA, 'Cargo reativado.', ({ app, quem }) => mudarSituacaoCargo(app.planilhas, quem, texto(f, 'id'), numero(f, 'versao'), true));
}

/** Liga uma característica já cadastrada ao cargo (ou muda o nível dela). */
export async function acaoDefinirNivel(f: FormData) {
  const cargoId = texto(f, 'cargo_id');
  return executar(`${LISTA}/${cargoId}`, 'Nível esperado salvo.', ({ app, quem }) =>
    definirNivelEsperado(app.planilhas, quem, { cargoId, caracteristicaId: texto(f, 'caracteristica_id'), nivel: numero(f, 'nivel') }),
  );
}

export async function acaoRetirarCaracteristicaDoCargo(f: FormData) {
  const cargoId = texto(f, 'cargo_id');
  return executar(`${LISTA}/${cargoId}`, 'Característica retirada do cargo.', ({ app, quem }) =>
    retirarCaracteristicaDoCargo(app.planilhas, quem, texto(f, 'id'), numero(f, 'versao')),
  );
}

export async function acaoCriarCaracteristica(f: FormData) {
  const volta = texto(f, 'volta') || CATALOGO;
  return executar(volta, 'Característica cadastrada.', ({ app, quem }) => criarCaracteristica(app.planilhas, quem, texto(f, 'nome')));
}

export async function acaoDesativarCaracteristica(f: FormData) {
  return executar(CATALOGO, 'Característica desativada.', ({ app, quem }) => mudarSituacaoCaracteristica(app.planilhas, quem, texto(f, 'id'), numero(f, 'versao'), false));
}

export async function acaoReativarCaracteristica(f: FormData) {
  return executar(CATALOGO, 'Característica reativada.', ({ app, quem }) => mudarSituacaoCaracteristica(app.planilhas, quem, texto(f, 'id'), numero(f, 'versao'), true));
}

export async function acaoCriarPergunta(f: FormData) {
  return executar(CATALOGO, 'Pergunta cadastrada.', ({ app, quem }) => criarPergunta(app.planilhas, quem, { caracteristicaId: texto(f, 'caracteristica_id'), texto: texto(f, 'texto') }));
}

export async function acaoEditarPergunta(f: FormData) {
  return executar(CATALOGO, 'Pergunta atualizada.', ({ app, quem }) => editarPergunta(app.planilhas, quem, texto(f, 'id'), numero(f, 'versao'), texto(f, 'texto')));
}

export async function acaoDesativarPergunta(f: FormData) {
  return executar(CATALOGO, 'Pergunta desativada.', ({ app, quem }) => mudarSituacaoPergunta(app.planilhas, quem, texto(f, 'id'), numero(f, 'versao'), false));
}

export async function acaoReativarPergunta(f: FormData) {
  return executar(CATALOGO, 'Pergunta reativada.', ({ app, quem }) => mudarSituacaoPergunta(app.planilhas, quem, texto(f, 'id'), numero(f, 'versao'), true));
}
