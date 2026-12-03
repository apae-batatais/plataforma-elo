/**
 * Endereço de conexão de cada banco (ADR-042, regra 8): guardado cifrado com a mesma chave das
 * credenciais (ADR-028), amarrado à instituição. Um valor copiado de uma instituição para outra não decifra.
 */
import { cifrar, decifrar } from '@/nucleo/credenciais/cifra';

const contexto = (instituicao: string) => `banco:${instituicao}`;

export interface Conexao {
  aplicacao: string;
  migracao?: string;
}

export function cifrarConexao(instituicao: string, c: Conexao, segredo?: string): string {
  return cifrar(JSON.stringify(c), contexto(instituicao), segredo);
}

export function decifrarConexao(instituicao: string, cifrado: string, segredo?: string): Conexao {
  return JSON.parse(decifrar(cifrado, contexto(instituicao), segredo)) as Conexao;
}
