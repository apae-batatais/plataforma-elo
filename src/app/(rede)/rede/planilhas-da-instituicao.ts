import 'server-only';
import type { Planilhas } from '@/nucleo/armazenamento/tabela';
import type { Instituicao } from '@/nucleo/config';
import { ErroBancoAusente, ErroBancoDesatualizado } from '@/nucleo/banco/banco';
import { aplicacaoDa } from '@/plataforma/aplicacao';
import { configGeral } from '@/plataforma/instituicao';
import type { administradorDaRedeLogado } from '@/plataforma/sessao-rede';

type Adm = NonNullable<Awaited<ReturnType<typeof administradorDaRedeLogado>>>;

/**
 * O banco de uma instituição, para conferir e aplicar a atualização (ADR-042).
 * `null` enquanto a instituição não tem banco criado ou ele está esperando "Atualizar banco". Na demonstração, cada instituição fictícia
 * tem o próprio banco em memória.
 */
export async function bancoDaInstituicao(adm: Adm, inst: Instituicao): Promise<Planilhas | null> {
  if (!adm.demonstracao && !inst.bancoConexao) return null;
  try {
    return (await aplicacaoDa(configGeral(), inst)).planilhas;
  } catch (erro) {
    if (erro instanceof ErroBancoAusente || erro instanceof ErroBancoDesatualizado) return null;
    throw erro;
  }
}
