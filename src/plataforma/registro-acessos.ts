/**
 * Registro central de acessos acompanhando a tela Acessos (ADR-052, regra 7). Somente servidor.
 * Sem Rede configurada, só roda a ação.
 */
import 'server-only';
import { comRegistroDeAcessos as comRegistro } from '@/nucleo/rede/acessos';
import { configGeral } from './instituicao';
import { aplicacaoDaRede } from './rede';

export async function comRegistroDeAcessos<T>(
  instituicao: string,
  autor: string,
  mudanca: { registrar?: string[]; encerrar?: string[] },
  acao: () => Promise<T>,
): Promise<T> {
  const rede = await aplicacaoDaRede(configGeral()).catch(() => null);
  return rede ? comRegistro(rede.planilhas, instituicao, autor, mudanca, acao) : acao();
}
