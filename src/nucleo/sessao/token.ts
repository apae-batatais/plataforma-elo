/**
 * Sessão assinada (cookie). Guarda só o e-mail, o nome e a instituição; as
 * permissões são lidas a cada requisição, para que uma mudança de acesso valha
 * na hora. A sessão de uma instituição não vale em outra (ADR-012).
 */
import { SignJWT, jwtVerify } from 'jose';

export const DURACAO_SESSAO_HORAS = 8;

const chave = (segredo: string) => new TextEncoder().encode(segredo);

export interface Sessao {
  email: string;
  nome: string;
  /** Código da instituição em que a pessoa entrou (sessões antigas não têm). */
  instituicao?: string;
  /** Sessão de candidato (Talentos, ADR-041). Sem o campo, a sessão é de colaborador (login Google). */
  tipo?: 'colaborador' | 'candidato';
}

export const tipoDaSessao = (s: Sessao): 'colaborador' | 'candidato' => s.tipo ?? 'colaborador';

export async function assinarSessao(segredo: string, email: string, nome: string, instituicao?: string, tipo?: 'candidato'): Promise<string> {
  return new SignJWT({ nome, ...(instituicao ? { inst: instituicao } : {}), ...(tipo ? { tipo } : {}) })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(email)
    .setIssuedAt()
    .setExpirationTime(`${DURACAO_SESSAO_HORAS}h`)
    .sign(chave(segredo));
}

export async function lerSessao(segredo: string, token: string | undefined): Promise<Sessao | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, chave(segredo), { algorithms: ['HS256'] });
    if (!payload.sub) return null;
    const nome = typeof payload.nome === 'string' ? payload.nome : payload.sub;
    const sessao: Sessao = { email: payload.sub, nome };
    if (typeof payload.inst === 'string') sessao.instituicao = payload.inst;
    if (payload.tipo === 'candidato') sessao.tipo = 'candidato';
    return sessao;
  } catch {
    return null;
  }
}

/**
 * A sessão vale nesta instituição? Precisa ter sido aberta nela. Sessão antiga,
 * sem instituição, só vale enquanto o Elo atende uma instituição só.
 */
export function sessaoValeNa(sessao: Sessao, instituicao: string, unica: boolean): boolean {
  return sessao.instituicao ? sessao.instituicao === instituicao : unica;
}
