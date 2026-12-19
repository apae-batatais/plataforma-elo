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
