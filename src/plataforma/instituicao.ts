/**
 * Qual instituição está sendo usada nesta requisição.
 * Em produção, pela instituição da sessão (endereço único, ADR-052): o endereço acessado não decide nada.
 * Nas rotas públicas do Talentos, pelo código no caminho. Na demonstração, pela escolha feita na tela de entrada (cookie).
 * Somente servidor.
 */
import 'server-only';
import { cookies, headers } from 'next/headers';
import { acharInstituicao, lerConfigGeral, type ConfigGeral, type Instituicao } from '@/nucleo/config';
import { lerSessao, tipoDaSessao } from '@/nucleo/sessao/token';
import { CABECALHO_INSTITUICAO } from './caminho-talentos';
import { instituicoesDoElo } from './rede';

export type { Instituicao };
export const COOKIE_INSTITUICAO_DEMONSTRACAO = 'elo_instituicao';
export const COOKIE_SESSAO = 'plataforma_sessao';

/** O endereço acessado não pertence a nenhuma instituição, ou a instituição está suspensa. */
export class ErroInstituicao extends Error {
  constructor(
    message: string,
    readonly motivo: 'desconhecida' | 'suspensa' | 'preparacao' | 'sem_sessao',
    /** Suspensa pela rotina por falta de pagamento (a tela explica e diz que o acesso volta ao regularizar). */
    readonly porPagamento = false,
  ) {
    super(message);
  }
}

let geral: ConfigGeral | undefined;
export function configGeral(): ConfigGeral {
  geral ??= lerConfigGeral();
  return geral;
}

export async function instituicaoAtual(): Promise<Instituicao> {
  const g = configGeral();
  const escolha = g.modo === 'demonstracao' ? (await cookies()).get(COOKIE_INSTITUICAO_DEMONSTRACAO)?.value : undefined;
  const todas = await instituicoesDoElo(g);
  // Rotas públicas `/i/<código>/...` (ADR-052): o middleware põe o código; ele vale no lugar do endereço.
  const codigoDoCaminho = (await headers()).get(CABECALHO_INSTITUICAO);
  let inst: Instituicao | null | undefined;
  if (codigoDoCaminho) inst = todas.find((i) => i.codigo === codigoDoCaminho);
  else if (g.modo === 'demonstracao') inst = acharInstituicao({ modo: g.modo, instituicoes: todas }, null, escolha);
  else {
    // Produção: a instituição é a da sessão (colaborador). Sem sessão, ainda não se sabe qual (entrada, escolha).
    const sessao = await lerSessao(g.segredoSessao, (await cookies()).get(COOKIE_SESSAO)?.value);
    if (!sessao?.instituicao || tipoDaSessao(sessao) !== 'colaborador') throw new ErroInstituicao('Entre para abrir a sua instituição.', 'sem_sessao');
    inst = todas.find((i) => i.codigo === sessao.instituicao);
  }
  if (!inst) throw new ErroInstituicao('Esta instituição não está cadastrada no Elo.', 'desconhecida');
  if (inst.situacao === 'preparacao') throw new ErroInstituicao(`A ${inst.nome} ainda está em preparação no Elo.`, 'preparacao');
  if (inst.situacao === 'suspensa') throw new ErroInstituicao(`O acesso da ${inst.nome} ao Elo está suspenso. Os dados continuam no banco da instituição.`, 'suspensa', !!inst.suspensaPorPagamento);
  return inst;
}
