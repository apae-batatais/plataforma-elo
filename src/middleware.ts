/**
 * Endereço público do Talentos por instituição (ADR-052): `/i/<código>/talentos-vagas/...` é servido pelas mesmas páginas
 * de `/talentos-vagas/...`, com o código da instituição num cabeçalho interno. O cabeçalho que vier do navegador é sempre
 * descartado: só este arquivo pode defini-lo.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { CABECALHO_INSTITUICAO, reescreverCaminhoTalentos } from '@/plataforma/caminho-talentos';

/** Endereço único do Elo (ADR-052); vazio em desenvolvimento e na demonstração (nada é redirecionado). */
const enderecoDoElo = () => (process.env.ENDERECO_DO_ELO ?? '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');

export function middleware(req: NextRequest) {
  const unico = enderecoDoElo();
  const host = (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '').toLowerCase().replace(/:\d+$/, '');
  // Endereço antigo (ex.: o de uma instituição) → redirecionamento permanente ao único, com caminho e parâmetros.
  if (unico && host && host !== unico.replace(/:\d+$/, '') && !req.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.redirect(`https://${unico}${req.nextUrl.pathname}${req.nextUrl.search}`, 308);
  }
  const cabecalhos = new Headers(req.headers);
  cabecalhos.delete(CABECALHO_INSTITUICAO);
  cabecalhos.set('x-elo-caminho', req.nextUrl.pathname);
  const r = reescreverCaminhoTalentos(req.nextUrl.pathname);
  if (!r) {
    if (/^\/i\//.test(req.nextUrl.pathname)) return new NextResponse('Página não encontrada.', { status: 404 });
    return NextResponse.next({ request: { headers: cabecalhos } });
  }
  cabecalhos.set(CABECALHO_INSTITUICAO, r.codigo);
  const url = req.nextUrl.clone();
  url.pathname = r.destino;
  return NextResponse.rewrite(url, { request: { headers: cabecalhos } });
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg).*)'] };
