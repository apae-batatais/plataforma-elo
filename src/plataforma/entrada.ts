/**
 * Entrada única (ADR-052): depois do login, descobre em quais instituições a pessoa pode entrar,
 * escolhe uma (ou pergunta) e abre a sessão. Somente servidor.
 *
 * O registro central só indica ONDE tentar; quem decide o acesso é a tabela de usuários da própria instituição.
 */
import 'server-only';
import { cookies } from 'next/headers';
import { instituicoesPossiveis } from '@/nucleo/rede/acessos';
import type { Instituicao } from '@/nucleo/config';
import { podeEntrar } from '@/nucleo/sessao/carregar';
import { assinarSessao, DURACAO_SESSAO_HORAS, lerSessao } from '@/nucleo/sessao/token';
import { aplicacaoDa } from './aplicacao';
import { configGeral } from './instituicao';
import { aplicacaoDaRede, instituicoesDoElo } from './rede';

/** Cookie curto de quem já passou pelo Google mas ainda não escolheu a instituição. */
export const COOKIE_ESCOLHA = 'elo_escolha';
export const COOKIE_ULTIMA_INSTITUICAO = 'elo_ultima_instituicao';
const MARCA_ESCOLHA = '__escolha__';
/** Cookie assinado com o domínio que o Google confirmou no login (`hd`), para a troca de instituição (ADR-052, regra 5). */
export const COOKIE_DOMINIO_GOOGLE = 'elo_dominio_google';
const MARCA_DOMINIO = '__dominio__';

export const MENSAGEM_SEM_ACESSO = 'Este e-mail ainda não tem acesso ao Elo. Peça à administração da sua instituição.';

export interface Descoberta {
  instituicoes: Instituicao[];
  /** Quando não há nenhuma: o texto a mostrar (igual para e-mail desconhecido e sem acesso). */
  aviso?: string;
}

/** Instituições (ativas) em que o e-mail pode entrar: o registro central lista e a instituição confirma. */
export async function descobrirInstituicoes(email: string, hd?: string): Promise<Descoberta> {
  const geral = configGeral();
  const rede = await aplicacaoDaRede(geral);
  if (!rede) return { instituicoes: [], aviso: MENSAGEM_SEM_ACESSO };
  const todas = await instituicoesDoElo(geral);
  const e = email.trim().toLowerCase();
  const possiveis = await instituicoesPossiveis(rede.planilhas, todas, e, hd);
  const confirmadas: Instituicao[] = [];
  let falha: unknown;
  for (const inst of possiveis) {
    try {
      const app = await aplicacaoDa(geral, inst, todas.length === 1);
      const administradorInicial = inst.administradoresIniciais.includes(e);
      if (await podeEntrar(app.planilhas, e, administradorInicial)) confirmadas.push(inst);
    } catch (erro) {
      falha ??= erro;
    }
  }
  // Se todas as possíveis falharam por problema técnico (banco atrás, ausente), o problema aparece em vez de "sem acesso".
  if (!confirmadas.length && possiveis.length && falha) throw falha;
  if (confirmadas.length) return { instituicoes: confirmadas };
  // Única instituição ligada ao e-mail, mas suspensa ou em preparação: o mesmo aviso de antes.
  const naoAtivas = await instituicoesPossiveis(rede.planilhas, todas, e, hd, ['suspensa', 'preparacao']);
  if (naoAtivas.length === 1) {
    const i = naoAtivas[0];
    return {
      instituicoes: [],
      aviso:
        i.situacao === 'preparacao'
          ? `A ${i.nome} ainda está em preparação no Elo. A Administração da rede ativa o acesso assim que a configuração inicial estiver conferida.`
          : i.suspensaPorPagamento
            ? 'O acesso está suspenso por falta de pagamento. Os dados continuam guardados; ao regularizar, o acesso volta sozinho. Fale com a Administração da rede.'
            : `O acesso da ${i.nome} ao Elo está suspenso. Fale com a Administração da rede.`,
    };
  }
  return { instituicoes: [], aviso: MENSAGEM_SEM_ACESSO };
}

const opcoesCookie = { httpOnly: true, sameSite: 'lax' as const, path: '/', secure: process.env.NODE_ENV === 'production' };

/** O domínio do Google (`hd`) já conferido vai junto, dentro do cookie assinado, para a conferência da escolha. */
export async function guardarEscolhaPendente(email: string, nome: string, hd?: string): Promise<void> {
  (await cookies()).set(COOKIE_ESCOLHA, await assinarSessao(configGeral().segredoSessao, email, nome, `${MARCA_ESCOLHA}${hd ?? ''}`), {
    ...opcoesCookie,
    maxAge: DURACAO_SESSAO_HORAS * 3600,
  });
}

/** Quem já passou pelo Google e está escolhendo a instituição. */
export async function escolhaPendente(): Promise<{ email: string; nome: string; hd?: string } | null> {
  const s = await lerSessao(configGeral().segredoSessao, (await cookies()).get(COOKIE_ESCOLHA)?.value);
  if (!s?.instituicao?.startsWith(MARCA_ESCOLHA)) return null;
  const hd = s.instituicao.slice(MARCA_ESCOLHA.length);
  return { email: s.email, nome: s.nome, ...(hd ? { hd } : {}) };
}

export async function limparEscolhaPendente(): Promise<void> {
  (await cookies()).delete(COOKIE_ESCOLHA);
}

export async function lembrarInstituicao(codigo: string): Promise<void> {
  (await cookies()).set(COOKIE_ULTIMA_INSTITUICAO, codigo, { ...opcoesCookie, maxAge: 180 * 24 * 3600 });
}

/** A última instituição escolhida vem primeiro (só a ordem muda). */
export async function ordenarPelaUltima(lista: Instituicao[]): Promise<Instituicao[]> {
  const ultima = (await cookies()).get(COOKIE_ULTIMA_INSTITUICAO)?.value;
  return [...lista].sort((a, b) => Number(b.codigo === ultima) - Number(a.codigo === ultima));
}

/**
 * Guarda o domínio que o Google confirmou no login (`hd`; vazio em conta pessoal). A troca de instituição usa este valor,
 * nunca o final do e-mail: conta comum do Google com endereço do domínio não passa pela "entrada pelo domínio" (ADR-052, regra 5).
 */
export async function guardarDominioConfirmado(email: string, hd?: string): Promise<void> {
  (await cookies()).set(COOKIE_DOMINIO_GOOGLE, await assinarSessao(configGeral().segredoSessao, email, '', `${MARCA_DOMINIO}${hd ?? ''}`), {
    ...opcoesCookie,
    maxAge: DURACAO_SESSAO_HORAS * 3600,
  });
}

/** O `hd` confirmado no login desta pessoa, ou undefined (conta pessoal, cookie ausente ou de outro e-mail). */
export async function dominioConfirmado(email: string): Promise<string | undefined> {
  const s = await lerSessao(configGeral().segredoSessao, (await cookies()).get(COOKIE_DOMINIO_GOOGLE)?.value);
  if (!s?.instituicao?.startsWith(MARCA_DOMINIO) || s.email !== email.trim().toLowerCase()) return undefined;
  return s.instituicao.slice(MARCA_DOMINIO.length) || undefined;
}

export async function limparDominioConfirmado(): Promise<void> {
  (await cookies()).delete(COOKIE_DOMINIO_GOOGLE);
}

/** Instituições (ativas) a que a pessoa já logada pode trocar: refaz as regras 2 e 3 (ADR-052, regra 6). */
export async function instituicoesParaTroca(email: string): Promise<Instituicao[]> {
  return (await descobrirInstituicoes(email, await dominioConfirmado(email))).instituicoes;
}

/** Barato (só o registro central, sem abrir cada instituição): decide se o menu mostra "Trocar de instituição". */
export async function temMaisDeUmaInstituicao(email: string): Promise<boolean> {
  try {
    const geral = configGeral();
    const rede = await aplicacaoDaRede(geral);
    if (!rede) return false;
    return (await instituicoesPossiveis(rede.planilhas, await instituicoesDoElo(geral), email.trim().toLowerCase(), await dominioConfirmado(email))).length > 1;
  } catch {
    return false;
  }
}
