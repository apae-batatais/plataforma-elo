'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { lerTabela } from '@/nucleo/dados/tabela';
import { ErroArmazenamento, ErroEstruturaAusente } from '@/nucleo/armazenamento/armazenamento';
import { registrarAuditoria } from '@/nucleo/auditoria/auditoria';
import { Usuarios } from '@/nucleo/estrutura/tabelas';
import { conferirLoginGoogle, ErroLogin } from '@/nucleo/sessao/google';
import type { Instituicao } from '@/nucleo/config';
import { aplicacaoDa, obterAplicacao } from '@/plataforma/aplicacao';
import {
  descobrirInstituicoes,
  escolhaPendente,
  guardarDominioConfirmado,
  guardarEscolhaPendente,
  instituicoesParaTroca,
  lembrarInstituicao,
  limparDominioConfirmado,
  limparEscolhaPendente,
  MENSAGEM_SEM_ACESSO,
} from '@/plataforma/entrada';
import { COOKIE_INSTITUICAO_DEMONSTRACAO, configGeral } from '@/plataforma/instituicao';
import { instituicoesDoElo } from '@/plataforma/rede';
import { encerrarSessao, iniciarSessao, usuarioLogado } from '@/plataforma/sessao';

/** Demonstração: entra como um usuário fictício (sem senha, só dados fictícios). */
export async function entrarNaDemonstracao(formulario: FormData) {
  const app = await obterAplicacao();
  if (app.config.modo !== 'demonstracao') throw new Error('Entrada fictícia só existe na demonstração.');
  const email = String(formulario.get('email') ?? '');
  const conta = (await lerTabela(app.planilhas, Usuarios)).ativos().find((u) => u.email === email);
  if (!conta) throw new Error('Usuário fictício não encontrado.');
  const nome = String(formulario.get('nome') ?? email);
  // Pessoa fictícia com mais de uma instituição: passa pela tela de escolha, como em produção (ADR-052).
  if ((await descobrirInstituicoes(email)).instituicoes.length > 1) {
    await guardarEscolhaPendente(email, nome);
    redirect('/entrar/instituicao');
  }
  await iniciarSessao(email, nome);
  redirect('/');
}

/** Demonstração: troca a instituição fictícia (cada uma com os próprios dados). */
export async function escolherInstituicaoDemonstracao(formulario: FormData) {
  if (configGeral().modo !== 'demonstracao') throw new Error('A escolha de instituição só existe na demonstração.');
  const codigo = String(formulario.get('instituicao') ?? '');
  if (!(await instituicoesDoElo(configGeral())).some((i) => i.codigo === codigo && i.situacao === 'ativa'))
    throw new Error('Instituição fictícia não encontrada.');
  (await cookies()).set(COOKIE_INSTITUICAO_DEMONSTRACAO, codigo, { httpOnly: true, sameSite: 'lax', path: '/' });
  await encerrarSessao();
  redirect('/entrar');
}

/**
 * Produção: confere o login do Google e descobre as instituições do e-mail (ADR-052).
 * Uma só: entra direto. Mais de uma: a pessoa escolhe em /entrar/instituicao.
 */
export async function entrarComGoogle(credencial: string): Promise<{ erro?: string; destino?: string }> {
  const geral = configGeral();
  if (geral.modo !== 'producao') return { erro: 'Login Google desativado na demonstração.' };
  try {
    const id = await conferirLoginGoogle(credencial, geral.googleClientId, null);
    const { instituicoes, aviso } = await descobrirInstituicoes(id.email, id.hd);
    if (!instituicoes.length) return { erro: aviso ?? MENSAGEM_SEM_ACESSO };
    if (instituicoes.length > 1) {
      await guardarEscolhaPendente(id.email, id.nome, id.hd);
      return { destino: '/entrar/instituicao' };
    }
    await guardarDominioConfirmado(id.email, id.hd);
    await abrirNaInstituicao(id.email, id.nome, instituicoes[0]);
    return {};
  } catch (erro) {
    if (erro instanceof ErroLogin || erro instanceof ErroArmazenamento) return { erro: erro.message };
    throw erro;
  }
}

/** Abre a sessão na instituição escolhida e registra a entrada na auditoria dela. */
async function abrirNaInstituicao(email: string, nome: string, inst: Instituicao): Promise<void> {
  const geral = configGeral();
  const app = await aplicacaoDa(geral, inst, (await instituicoesDoElo(geral)).length === 1);
  await iniciarSessao(email, nome, inst.codigo);
  await lembrarInstituicao(inst.codigo);
  await limparEscolhaPendente();
  try {
    await registrarAuditoria(app.planilhas, { usuario: email, acao: 'entrada', entidade: 'sessao', detalhes: { instituicao: inst.codigo } });
  } catch (erro) {
    // Primeiro uso: a aba de auditoria ainda não existe; ela é criada em "Aplicar atualização".
    if (!(erro instanceof ErroEstruturaAusente)) throw erro;
  }
}

/** Tela de escolha: a instituição só vale se estiver entre as que o servidor lista para o e-mail (confere de novo). */
export async function escolherInstituicao(formulario: FormData) {
  const pendente = await escolhaPendente();
  if (!pendente) redirect('/entrar');
  const codigo = String(formulario.get('instituicao') ?? '');
  const { instituicoes } = await descobrirInstituicoes(pendente.email, pendente.hd).catch(() => ({ instituicoes: [] as Instituicao[] }));
  const escolhida = instituicoes.find((i) => i.codigo === codigo);
  if (!escolhida) redirect('/entrar/instituicao?erro=1');
  if (configGeral().modo === 'demonstracao')
    (await cookies()).set(COOKIE_INSTITUICAO_DEMONSTRACAO, escolhida.codigo, { httpOnly: true, sameSite: 'lax', path: '/' });
  await guardarDominioConfirmado(pendente.email, pendente.hd);
  await abrirNaInstituicao(pendente.email, pendente.nome, escolhida);
  redirect('/');
}

/**
 * Troca de instituição sem novo login do Google (regra 6): refaz a descoberta; se o acesso foi encerrado,
 * recusa com mensagem e a sessão atual continua valendo.
 */
export async function trocarInstituicao(formulario: FormData) {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  const codigo = String(formulario.get('instituicao') ?? '');
  const possiveis = await instituicoesParaTroca(usuario.email).catch(() => [] as Instituicao[]);
  const escolhida = possiveis.find((i) => i.codigo === codigo);
  if (!escolhida) redirect('/trocar-instituicao?erro=1');
  if (configGeral().modo === 'demonstracao')
    (await cookies()).set(COOKIE_INSTITUICAO_DEMONSTRACAO, escolhida.codigo, { httpOnly: true, sameSite: 'lax', path: '/' });
  await abrirNaInstituicao(usuario.email, usuario.nome, escolhida);
  redirect('/');
}

export async function sair() {
  await encerrarSessao();
  await limparEscolhaPendente();
  await limparDominioConfirmado();
  redirect('/entrar');
}
