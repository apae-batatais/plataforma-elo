import type { Faixa } from '../dominio/aderencia';

/** Cor da etiqueta de cada faixa de aderência (alta, média, baixa). */
export const TIPO_FAIXA: Record<Faixa, 'sucesso' | 'atencao' | 'erro'> = { alta: 'sucesso', media: 'atencao', baixa: 'erro' };
