/**
 * Bancos das instituições, do lado da plataforma (ADR-042, entrega 3). Somente servidor.
 * - Demonstração: cada "projeto" é um PGlite na memória do servidor (sem conta no Neon).
 * - Produção: projetos no Neon, pela chave `NEON_API_KEY`, na região `NEON_REGIAO` (padrão: São Paulo).
 */
import 'server-only';
import { criarBancoNeon } from '@/nucleo/banco/neon';
import { fabricaDeDemonstracao } from '@/nucleo/banco/fabrica-demonstracao';
import { projetosNeon } from '@/nucleo/banco/neon-api';
import type { FabricaDeBancos } from '@/nucleo/banco/provisionar';
import type { ConfigGeral } from '@/nucleo/config';
import { ErroRede } from '@/nucleo/rede/rede';

let demonstracao: FabricaDeBancos | undefined;

/** Região combinada para os bancos (`NEON_REGIAO`; padrão: São Paulo). */
export const regiaoDosBancos = (): string => (process.env.NEON_REGIAO ?? '').trim() || 'aws-sa-east-1';

export function fabricaDeBancos(geral: ConfigGeral): FabricaDeBancos {
  if (geral.modo === 'demonstracao') return (demonstracao ??= fabricaDeDemonstracao());
  const chave = (process.env.NEON_API_KEY ?? '').trim();
  if (!chave) throw new ErroRede('A chave do Neon (NEON_API_KEY) não está configurada na hospedagem. Peça ao DevOps para cadastrá-la.');
  return { projetos: projetosNeon(chave, regiaoDosBancos()), abrir: (c) => criarBancoNeon(c) };
}
