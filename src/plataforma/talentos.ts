/**
 * Talentos na plataforma (somente servidor): a porta pública do candidato (ADR-041).
 * Sessão própria (cookie `elo_candidato`, tipo `candidato`), nunca misturada com a do colaborador.
 */
import 'server-only';
import { cookies, headers } from 'next/headers';
import { AgenteAnthropic } from '@/modulos/talentos/agente/anthropic';
import { AgenteMemoria, type AgentePreenchimento } from '@/modulos/talentos/agente/contrato';
import { anonimizarVencidos } from '@/modulos/talentos/aplicacao/retencao';
import { candidatoDaSessao } from '@/modulos/talentos/aplicacao/conta';
import { assinarSessao, DURACAO_SESSAO_HORAS, lerSessao, tipoDaSessao } from '@/nucleo/sessao/token';
import { CABECALHO_INSTITUICAO, caminhoDoTalentos, prefixoDaInstituicao } from './caminho-talentos';
import { obterAplicacao, type Aplicacao } from './aplicacao';
import { desligadosPorPlano } from './apps-liberados';
import type { TarefaDaRotina } from './tarefa-da-rotina';

export const COOKIE_CANDIDATO = 'elo_candidato';

/** O Talentos só existe para instituição com banco criado (demonstração sempre tem). */
export const talentosDisponivel = (app: Aplicacao) => app.config.modo === 'demonstracao' || !!app.instituicao.bancoConexao;

/** A aplicação da instituição, ou null quando o Talentos ainda não está disponível nela. */
export async function aplicacaoDoTalentos(): Promise<Aplicacao | null> {
  try {
    const app = await obterAplicacao();
    return talentosDisponivel(app) && !desligadosPorPlano(app.instituicao.appsLiberados).has('talentos') ? app : null;
  } catch {
    return null;
  }
}

const agenteDaDemonstracao = new AgenteMemoria();

/**
 * Agente de preenchimento do currículo (ADR-044). Demonstração: agente simples em memória (nada sai de verdade).
 * Produção: serviço de IA da Anthropic, só se a variável `ANTHROPIC_API_KEY` estiver cadastrada na Netlify;
 * sem ela, o agente fica desligado e o formulário continua à mão.
 */
export function agenteDoTalentos(app: Aplicacao): AgentePreenchimento | null {
  if (app.config.modo === 'demonstracao') return agenteDaDemonstracao;
  const chave = (process.env.ANTHROPIC_API_KEY ?? '').trim();
  return chave ? new AgenteAnthropic(chave, (process.env.ANTHROPIC_MODELO ?? '').trim() || undefined) : null;
}

/** Candidato logado nesta instituição, ou null. Sessão de colaborador ou de outra instituição não vale. */
export async function candidatoLogado(): Promise<{ id: string; nome: string } | null> {
  const app = await aplicacaoDoTalentos();
  if (!app) return null;
  const sessao = await lerSessao(app.config.segredoSessao, (await cookies()).get(COOKIE_CANDIDATO)?.value);
  if (!sessao || tipoDaSessao(sessao) !== 'candidato' || sessao.instituicao !== app.instituicao.codigo) return null;
  return candidatoDaSessao(app.planilhas, sessao.email);
}

export async function iniciarSessaoCandidato(app: Aplicacao, candidatoId: string, nome: string): Promise<void> {
  (await cookies()).set(COOKIE_CANDIDATO, await assinarSessao(app.config.segredoSessao, candidatoId, nome, app.instituicao.codigo, 'candidato'), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: DURACAO_SESSAO_HORAS * 3600,
  });
}

export async function encerrarSessaoCandidato(): Promise<void> {
  const c = await cookies();
  c.delete({ name: COOKIE_CANDIDATO, path: '/' });
  c.delete({ name: COOKIE_CANDIDATO, path: '/talentos-vagas' });
}

/**
 * Montador dos caminhos públicos do Talentos: dentro de `/i/<código>/talentos-vagas` mantém o prefixo; pelo endereço da
 * instituição (modo antigo) devolve o caminho como veio. Passe sempre caminhos que começam com `/talentos-vagas`.
 */
export async function rotasDoTalentos(): Promise<(caminho: string) => string> {
  const codigo = (await headers()).get(CABECALHO_INSTITUICAO);
  return (caminho) => caminhoDoTalentos(codigo, caminho);
}

/** Endereço da instituição que o candidato está usando, para os links dos e-mails: sempre `.../i/<código>` (ADR-052). */
export async function enderecoDaInstituicao(codigoDaInstituicao: string): Promise<string> {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost';
  const protocolo = h.get('x-forwarded-proto') ?? (/^localhost|^127\./.test(host) ? 'http' : 'https');
  return `${protocolo}://${host}${prefixoDaInstituicao(codigoDaInstituicao)}`;
}

/** Rotina (ADR-041): anonimiza candidato sem atividade há 24 meses e apaga o arquivo de currículo enviado. */
export const tarefaDeRetencaoDosTalentos: TarefaDaRotina = {
  id: 'talentos.retencao',
  async executar(app, agora) {
    if (!talentosDisponivel(app)) return {};
    return anonimizarVencidos(app.planilhas, app.arquivos, agora);
  },
};

