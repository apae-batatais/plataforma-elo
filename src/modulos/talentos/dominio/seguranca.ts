/**
 * Senha, token e limite de tentativas do candidato (ADR-041). Sem biblioteca nova:
 * `scrypt` e `randomBytes` do próprio Node (como em `nucleo/credenciais/cifra.ts`).
 */
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const CUSTO = 16384;
const TAMANHO = 64;

function derivar(senha: string, sal: Buffer, custo: number): Promise<Buffer> {
  return new Promise((ok, falha) => scrypt(senha.normalize('NFKC'), sal, TAMANHO, { N: custo, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? falha(e) : ok(k))));
}

/** Guarda `scrypt$custo$sal$hash`: o custo vai junto para poder subir depois sem invalidar senhas antigas. */
export async function hashDaSenha(senha: string): Promise<string> {
  const sal = randomBytes(16);
  const k = await derivar(senha, sal, CUSTO);
  return `scrypt$${CUSTO}$${sal.toString('base64url')}$${k.toString('base64url')}`;
}

export async function senhaConfere(senha: string, guardado: string | null): Promise<boolean> {
  const [alg, custo, sal, hash] = (guardado ?? '').split('$');
  if (alg !== 'scrypt' || !custo || !sal || !hash) {
    // Gasta o mesmo tempo de uma conferência de verdade (não revela se o e-mail existe).
    await derivar(senha, Buffer.alloc(16), CUSTO);
    return false;
  }
  const esperado = Buffer.from(hash, 'base64url');
  const obtido = await derivar(senha, Buffer.from(sal, 'base64url'), Number(custo));
  return esperado.length === obtido.length && timingSafeEqual(esperado, obtido);
}

export const resumoDoToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** Valor aleatório enviado ao candidato; só o resumo dele é guardado. */
export function novoToken(): { token: string; resumo: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, resumo: resumoDoToken(token) };
}

/**
 * Limite de tentativas de entrada por e-mail: depois de `maximo` erros dentro da janela, espera.
 * Fica na memória do servidor (cada cópia conta à parte): freia quem tenta adivinhar senha, sem tabela nova.
 */
export class LimiteDeTentativas {
  private readonly erros = new Map<string, number[]>();
  constructor(
    private readonly maximo = 5,
    private readonly janelaMs = 15 * 60 * 1000,
  ) {}

  private recentes(chave: string, agora: number): number[] {
    const l = (this.erros.get(chave) ?? []).filter((t) => agora - t < this.janelaMs);
    if (l.length) this.erros.set(chave, l);
    else this.erros.delete(chave);
    return l;
  }

  bloqueado(chave: string, agora = Date.now()): boolean {
    return this.recentes(chave, agora).length >= this.maximo;
  }

  falhou(chave: string, agora = Date.now()): void {
    this.erros.set(chave, [...this.recentes(chave, agora), agora]);
  }

  acertou(chave: string): void {
    this.erros.delete(chave);
  }
}
