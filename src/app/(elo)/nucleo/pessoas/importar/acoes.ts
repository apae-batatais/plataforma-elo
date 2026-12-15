'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ErroPermissao } from '@/nucleo/acesso/autorizador';
import { ErroValidacao } from '@/nucleo/acesso/gestao';
import { lerXlsx } from '@/nucleo/importacao/leitura-xlsx';
import type { AbaResumida } from '@/nucleo/importacao/planilha';
import {
  analisarPessoas,
  descreverArquivoDePessoas,
  importarPessoas,
  lerMapeamentoPessoas,
  type AnaliseDePessoas,
  type MapeamentoPessoas,
  type ResultadoDaImportacao,
} from '@/nucleo/pessoas/importacao';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { usuarioLogado } from '@/plataforma/sessao';

const MAXIMO_BYTES = 5 * 1024 * 1024;

export type RespostaArquivo = { erro?: string; abas?: AbaResumida[]; sugestao?: MapeamentoPessoas | null };
export type RespostaAnalise = { erro?: string; analise?: AnaliseDePessoas };
export type RespostaGravacao = { erro?: string; resultado?: ResultadoDaImportacao };

async function contexto() {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  return { usuario, app: await obterAplicacao() };
}

const conhecido = (e: unknown) => e instanceof ErroValidacao || e instanceof ErroPermissao;

async function abasDoArquivo(f: FormData) {
  const arquivo = f.get('arquivo');
  if (!(arquivo instanceof File) || arquivo.size === 0) throw new ErroValidacao('Escolha o arquivo .xlsx com a lista de pessoas.');
  if (arquivo.size > MAXIMO_BYTES) throw new ErroValidacao('O arquivo passa de 5 MB. Divida a lista em arquivos menores.');
  return lerXlsx(await arquivo.arrayBuffer());
}

/** Passo 1: lê as abas do arquivo e sugere o DE-PARA. Não grava nada. */
export async function acaoLerArquivoDePessoas(f: FormData): Promise<RespostaArquivo> {
  const { usuario } = await contexto();
  try {
    return descreverArquivoDePessoas(usuario.autorizador, await abasDoArquivo(f));
  } catch (erro) {
    if (conhecido(erro)) return { erro: (erro as Error).message };
    throw erro;
  }
}

/** Passo 2: lê o arquivo pelo DE-PARA escolhido e mostra o relatório. Não grava nada. */
export async function acaoAnalisarPessoas(f: FormData): Promise<RespostaAnalise> {
  const { usuario, app } = await contexto();
  try {
    const mapeamento = lerMapeamentoPessoas(JSON.parse(String(f.get('mapeamento') ?? 'null')));
    return { analise: await analisarPessoas(app.planilhas, usuario.autorizador, await abasDoArquivo(f), mapeamento) };
  } catch (erro) {
    if (conhecido(erro)) return { erro: (erro as Error).message };
    if (erro instanceof SyntaxError) return { erro: 'O DE-PARA das colunas veio incompleto. Confira as escolhas e tente de novo.' };
    throw erro;
  }
}

/** Passo 3: grava (o servidor refaz tudo). Sem pessoas de fora, volta à lista; senão, mostra o motivo. */
export async function acaoImportarPessoas(f: FormData): Promise<RespostaGravacao> {
  const { usuario, app } = await contexto();
  let resultado: ResultadoDaImportacao;
  try {
    resultado = await importarPessoas(app.planilhas, usuario.autorizador, JSON.parse(String(f.get('proposta') ?? 'null')));
  } catch (erro) {
    if (conhecido(erro)) return { erro: (erro as Error).message };
    if (erro instanceof SyntaxError) return { erro: 'A importação veio incompleta. Envie o arquivo de novo.' };
    throw erro;
  }
  revalidatePath('/nucleo/pessoas');
  if (resultado.deFora.length > 0) return { resultado };
  const n = resultado.cadastradas;
  redirect(`/nucleo/pessoas?ok=${encodeURIComponent(n === 1 ? '1 pessoa cadastrada.' : `${n} pessoas cadastradas.`)}`);
}
