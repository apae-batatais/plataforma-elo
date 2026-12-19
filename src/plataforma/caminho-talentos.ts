/**
 * Caminho público do Talentos por instituição (ADR-052): `/i/<código>/talentos/...`.
 * Funções puras (sem dependência de servidor), usadas pelo middleware e pelas telas.
 */

/** Cabeçalho posto só pelo middleware (e sempre apagado do que vem do navegador). */
export const CABECALHO_INSTITUICAO = 'x-elo-instituicao';

const PADRAO = /^\/i\/([^/]+)\/talentos(\/.*)?$/;

/** `/i/<código>/talentos/x` → `{ codigo, destino: '/talentos/x' }`; outro caminho → null. */
export function reescreverCaminhoTalentos(pathname: string): { codigo: string; destino: string } | null {
  const m = PADRAO.exec(pathname);
  if (!m) return null;
  let codigo: string;
  try {
    codigo = decodeURIComponent(m[1]).toLowerCase();
  } catch {
    return null;
  }
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(codigo)) return null;
  return { codigo, destino: `/talentos${m[2] ?? ''}` };
}

/** Prefixo das rotas públicas do Talentos: com código, `/i/<código>`; sem, vazio (acesso pelo endereço da instituição). */
export const prefixoDaInstituicao = (codigo: string | null | undefined) => (codigo ? `/i/${encodeURIComponent(codigo)}` : '');

/** Gera o caminho final a partir de um caminho `/talentos/...` (o resto, como `?erro=`, segue igual). */
export const caminhoDoTalentos = (codigo: string | null | undefined, caminho: string) => `${prefixoDaInstituicao(codigo)}${caminho}`;
