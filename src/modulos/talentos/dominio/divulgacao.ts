/** Regras puras da divulgação pública do Talentos (#380, ADR-051). */
export const TIPOS_DE_IMAGEM = ['jpeg', 'png', 'webp'] as const;
export type TipoDeImagem = (typeof TIPOS_DE_IMAGEM)[number];

export const MIME_DA_IMAGEM: Record<TipoDeImagem, string> = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export const LIMITES_DIVULGACAO = {
  imagens: 6,
  imagemBytes: 2 * 1024 * 1024,
  titulo: 80,
  texto: 1500,
  textoAlternativo: 200,
} as const;

export const tipoDaImagem = (mime: string): TipoDeImagem | null => TIPOS_DE_IMAGEM.find((t) => MIME_DA_IMAGEM[t] === mime) ?? null;

export function conferirImagem(a: { mime: string; tamanho: number }): string[] {
  const erros: string[] = [];
  if (!tipoDaImagem(a.mime)) erros.push('Envie uma imagem JPEG, PNG ou WebP.');
  if (a.tamanho <= 0) erros.push('O arquivo está vazio.');
  if (a.tamanho > LIMITES_DIVULGACAO.imagemBytes) erros.push('A imagem passa de 2 MB. Reduza o tamanho e envie de novo.');
  return erros;
}

/** Conteúdo da página pública (#438): listas curtas, digitadas à mão, em texto simples. */
export const LIMITES_CONTEUDO = {
  depoimentos: 3,
  numeros: 4,
  beneficios: 6,
  nome: 80,
  cargo: 80,
  depoimento: 400,
  valor: 20,
  legenda: 120,
  beneficio: 120,
} as const;

/** Meses depois dos quais o depoimento pede nova confirmação de quem edita (regra 12). */
export const MESES_DO_AVISO_DE_DEPOIMENTO = 6;

export interface Consentimento { em: string; por: string }
export interface Depoimento { nome: string; cargo: string; texto: string; consentimento: Consentimento }
export interface NumeroDeImpacto { valor: string; legenda: string }
export interface Beneficio { texto: string }

/** Campo de uma linha: sem HTML a interpretar (a tela escreve como texto) e quebras de linha viram espaço. */
export const umaLinha = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

/** Mais de 6 meses (calendário) desde a confirmação: 6 meses menos um dia não avisa; 6 meses e um dia avisa. */
export function confirmacaoAntiga(em: string, agora: Date): boolean {
  const limite = new Date(em);
  if (Number.isNaN(limite.getTime())) return true;
  limite.setUTCMonth(limite.getUTCMonth() + MESES_DO_AVISO_DE_DEPOIMENTO);
  return agora.getTime() > limite.getTime();
}

/** Lê a coluna jsonb guardada; formato inesperado vira lista vazia (a página nunca falha por isso). */
export function lerLista<T>(json: string | null | undefined, valido: (x: unknown) => x is T): T[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter(valido) : [];
  } catch {
    return [];
  }
}

const eTexto = (x: unknown): x is string => typeof x === 'string';
const eObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;
export const eDepoimento = (x: unknown): x is Depoimento =>
  eObjeto(x) && eTexto(x.nome) && eTexto(x.cargo) && eTexto(x.texto) && eObjeto(x.consentimento) && eTexto(x.consentimento.em) && eTexto(x.consentimento.por);
export const eNumero = (x: unknown): x is NumeroDeImpacto => eObjeto(x) && eTexto(x.valor) && eTexto(x.legenda);
export const eBeneficio = (x: unknown): x is Beneficio => eObjeto(x) && eTexto(x.texto);
