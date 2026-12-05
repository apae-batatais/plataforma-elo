/**
 * Aderência ao cargo (T2, regra 13): por característica, nunca uma nota geral e nunca um número para quem lê.
 * Função pura: recebe o nível esperado e as respostas (1 a 5) e devolve só a faixa.
 */

export const FAIXAS = ['alta', 'media', 'baixa'] as const;
export type Faixa = (typeof FAIXAS)[number];

export const ROTULO_FAIXA: Record<Faixa, string> = { alta: 'Aderência alta', media: 'Aderência média', baixa: 'Aderência baixa' };

/** Explicação que acompanha a faixa na tela. */
export const EXPLICACAO_FAIXA: Record<Faixa, string> = {
  alta: 'As respostas ficaram a até 1 ponto do nível que o cargo espera.',
  media: 'As respostas ficaram entre 1 e 2 pontos do nível que o cargo espera.',
  baixa: 'As respostas ficaram a mais de 2 pontos do nível que o cargo espera.',
};

export const NIVEL_MINIMO = 1;
export const NIVEL_MAXIMO = 5;
export const ESCALA_DAS_PERGUNTAS = 5;

const folga = 1e-9;

/** Diferença até 1 = alta; até 2 = média; acima disso = baixa. */
export function faixaDaDiferenca(diferenca: number): Faixa {
  const d = Math.abs(diferenca);
  if (d <= 1 + folga) return 'alta';
  if (d <= 2 + folga) return 'media';
  return 'baixa';
}

export function nivelValido(n: number): boolean {
  return Number.isInteger(n) && n >= NIVEL_MINIMO && n <= NIVEL_MAXIMO;
}

export interface NivelEsperado {
  caracteristicaId: string;
  nivel: number;
}
export interface RespostaDeFit {
  caracteristicaId: string;
  /** 1 a 5 (concordância). */
  valor: number;
}
export interface AderenciaDaCaracteristica {
  caracteristicaId: string;
  /** `null` quando não há resposta para a característica (nada a comparar). */
  faixa: Faixa | null;
}

/** Uma faixa por característica do cargo, na ordem em que o cargo as lista. O número da média não sai daqui. */
export function calcularAderencia(esperados: readonly NivelEsperado[], respostas: readonly RespostaDeFit[]): AderenciaDaCaracteristica[] {
  return esperados.map((e) => {
    const valores = respostas.filter((r) => r.caracteristicaId === e.caracteristicaId).map((r) => r.valor);
    if (!valores.length) return { caracteristicaId: e.caracteristicaId, faixa: null };
    const media = valores.reduce((soma, v) => soma + v, 0) / valores.length;
    return { caracteristicaId: e.caracteristicaId, faixa: faixaDaDiferenca(media - e.nivel) };
  });
}
