/** Leitura do texto de um Word (.docx = arquivo zip com `word/document.xml`), sem biblioteca nova. */
import { inflateRawSync } from 'node:zlib';
import { ErroAgente } from './contrato';

const LIMITE_XML = 20 * 1024 * 1024;

function lerEntrada(z: Buffer, nome: string): Buffer | null {
  // Diretório central no fim do zip: lista cada entrada com tamanho e posição.
  let fim = -1;
  for (let i = z.length - 22; i >= Math.max(0, z.length - 65_557); i--) {
    if (z.readUInt32LE(i) === 0x06054b50) {
      fim = i;
      break;
    }
  }
  if (fim < 0) return null;
  let pos = z.readUInt32LE(fim + 16);
  const total = z.readUInt16LE(fim + 10);
  for (let n = 0; n < total && pos + 46 <= z.length; n++) {
    if (z.readUInt32LE(pos) !== 0x02014b50) return null;
    const metodo = z.readUInt16LE(pos + 10);
    const tamComp = z.readUInt32LE(pos + 20);
    const tamNome = z.readUInt16LE(pos + 28);
    const extra = z.readUInt16LE(pos + 30);
    const comentario = z.readUInt16LE(pos + 32);
    const local = z.readUInt32LE(pos + 42);
    if (z.toString('utf8', pos + 46, pos + 46 + tamNome) === nome) {
      const dados = local + 30 + z.readUInt16LE(local + 26) + z.readUInt16LE(local + 28);
      const bruto = z.subarray(dados, dados + tamComp);
      if (metodo === 0) return Buffer.from(bruto);
      if (metodo === 8) return inflateRawSync(bruto, { maxOutputLength: LIMITE_XML });
      return null;
    }
    pos += 46 + tamNome + extra + comentario;
  }
  return null;
}

const entidades: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };

export async function textoDoDocx(dados: Uint8Array): Promise<string> {
  let xml: Buffer | null;
  try {
    xml = lerEntrada(Buffer.from(dados), 'word/document.xml');
  } catch {
    throw new ErroAgente('Não foi possível ler o arquivo Word.');
  }
  if (!xml) throw new ErroAgente('Não foi possível ler o arquivo Word.');
  return xml
    .toString('utf8')
    .replace(/<\/w:p>|<w:br\s*\/>|<w:tab\s*\/>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(amp|lt|gt|quot|apos);/g, (m) => entidades[m])
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
