/**
 * Endereço público do Talentos por instituição (ADR-052): `/i/<código>/talentos/...` é servido pelas mesmas páginas
 * de `/talentos/...`, com o código da instituição num cabeçalho interno. O cabeçalho que vier do navegador é sempre
 * descartado: só este arquivo pode defini-lo.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { CABECALHO_INSTITUICAO, reescreverCaminhoTalentos } from '@/plataforma/caminho-talentos';

export function middleware(req: NextRequest) {
  const cabecalhos = new Headers(req.headers);
  cabecalhos.delete(CABECALHO_INSTITUICAO);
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
