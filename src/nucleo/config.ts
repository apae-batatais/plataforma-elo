/**
 * Configuração da plataforma, lida das variáveis de ambiente da hospedagem.
 *
 * Duas situações:
 * - Demonstração (MODO_DEMONSTRACAO=1, ou faltando as credenciais do Google):
 *   dados fictícios em memória; entrada escolhendo um usuário fictício.
 *   Nesse modo as credenciais do Google são IGNORADAS, para que o login
 *   fictício nunca chegue perto de dados reais.
 * - Produção: planilhas reais pela conta de serviço; login Google institucional.
 *
 * Instituições (ADR-012): o Elo atende uma ou várias instituições (OSCs ou
 * entidades). Cada uma tem nome, domínio de e-mail, endereços de acesso e as
 * próprias planilhas. Nada de uma instituição específica fica no código.
 * O cadastro das instituições mora no banco da Operadora (variável REDE e
 * BANCO_REDE_URL, ADR-042); em produção, `instituicoes` começa vazia e a
 * plataforma a preenche com esse cadastro.
 */
import { z } from 'zod';
import { UNIDADES_FICTICIAS } from './estrutura/dados-ficticios';

/** Problema na configuração da hospedagem. A mensagem cita só nomes de variáveis, nunca valores. */
export class ErroConfiguracao extends Error {}

export interface Instituicao {
  codigo: string;
  /** Nome curto, como aparece na interface (ex.: "Instituição Exemplo"). */
  nome: string;
  /** Razão social. */
  nomeCompleto: string;
  /** Domínio dos e-mails que podem entrar (ex.: instituicao.org.br). */
  dominio: string;
  /** Sem uso desde o endereço único (ADR-052): sempre vazio. */
  enderecos: string[];
  /** Todo e-mail do domínio pode tentar entrar (ADR-052). */
  entradaPorDominio?: boolean;
  situacao: 'preparacao' | 'ativa' | 'suspensa';
  /** Planilhas no Drive da instituição (vazio na demonstração). */
  planilhas: Record<string, string>;
  /** Pasta da instituição no Drive compartilhado, onde o Elo cria as planilhas (ADR-018). */
  pasta?: string;
  administradoresIniciais: string[];
  /** E-mail institucional de envio ("não-responda@"), do domínio da instituição (ADR-027). Sem ele, o Elo não envia e-mail. */
  remetenteEmail?: string;
  /** Unidades gravadas por "Aplicar atualização" quando a aba está vazia. */
  unidades: readonly { codigo: string; nome: string }[];
  /** Projeto do banco da instituição no Neon (ADR-042); ausente enquanto o banco não foi criado. */
  bancoProjeto?: string;
  /** Endereço de conexão do banco, **cifrado**. Nunca vai para tela, log nem navegador. */
  bancoConexao?: string;
  /** Apps do plano contratado mais os complementos (ADR-048). Ausente = instituição isenta: todos os apps. */
  appsLiberados?: readonly string[];
  /** Suspensa pela rotina por falta de pagamento (a tela de suspensão explica o motivo; #357). */
  suspensaPorPagamento?: boolean;
}

const esquemaGeral = z.object({
  contaServico: z.object({ client_email: z.email(), private_key: z.string().min(20) }),
  googleClientId: z
    .string()
    .regex(
      /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/,
      'GOOGLE_CLIENT_ID deve ser o "ID do cliente" OAuth (formato 123…-abc….apps.googleusercontent.com), sem aspas nem espaços',
    ),
  segredoSessao: z.string().min(32, 'SESSAO_SEGREDO precisa de pelo menos 32 caracteres'),
});

/**
 * A Operadora do Elo (ADR-012): planilha da rede (cadastro das instituições),
 * domínio dos e-mails de quem administra a rede, endereços da área da rede e
 * administradores iniciais. Variável REDE (JSON).
 */
export interface Rede {
  planilha: string;
  dominio: string;
  /** Endereços em que a área da rede pode ser aberta (vazio: qualquer um). */
  enderecos: string[];
  administradores: string[];
  /** Nome da Operadora; só a demonstração usa (cabeçalho da rede). */
  nome?: string;
}

const esquemaRede = z.object({
  /** Planilha da rede (até a rede passar para o banco, ADR-042); com `BANCO_REDE_URL` configurada não é usada. */
  planilha: z.string().min(10).optional(),
  dominio: z.string().min(3),
  enderecos: z.array(z.string().min(3)).default([]),
  administradores: z.array(z.email()).min(1, 'informe pelo menos um administrador da rede'),
});

/** Configuração de toda a hospedagem: credenciais da Operadora e as instituições. */
export type ConfigGeral =
  | { modo: 'demonstracao'; segredoSessao: string; instituicoes: Instituicao[]; rede: Rede }
  | ({ modo: 'producao'; instituicoes: Instituicao[]; rede: Rede | null } & z.infer<typeof esquemaGeral>);

/** Operadora fictícia da demonstração. */
export const REDE_DEMONSTRACAO: Rede = { planilha: 'rede', dominio: 'exemplo.local', enderecos: [], administradores: ['rede@exemplo.local'], nome: 'Instituição Operadora da Plataforma' };

function lerRede(env: Record<string, string | undefined>): Rede | null {
  const v = json('REDE', env.REDE);
  if (v === undefined) return null;
  const r = esquemaRede.safeParse(v);
  if (!r.success) throw new ErroConfiguracao(`A variável REDE está incompleta ou inválida: ${faltas(r)}.`);
  const limpar = (e: string) => e.toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  return { planilha: r.data.planilha ?? '', dominio: r.data.dominio.toLowerCase(), enderecos: r.data.enderecos.map(limpar), administradores: r.data.administradores.map((e) => e.toLowerCase()) };
}

/** Configuração vista por uma instituição (o formato usado pelas telas). */
export type Config =
  | { modo: 'demonstracao'; dominio: string; segredoSessao: string }
  | {
      modo: 'producao';
      contaServico: { client_email: string; private_key: string };
      googleClientId: string;
      segredoSessao: string;
      dominio: string;
      planilhas: Record<string, string>;
      administradoresIniciais: string[];
    };

/** Instituições fictícias da demonstração: duas, para conferir que uma não vê a outra. */
export const INSTITUICOES_DEMONSTRACAO: Instituicao[] = [
  {
    codigo: 'exemplo',
    nome: 'Instituição Exemplo A',
    nomeCompleto: 'Instituição Exemplo A (fictícia)',
    dominio: 'exemplo.local',
    enderecos: [],
    situacao: 'ativa',
    planilhas: {},
    administradoresIniciais: [],
    remetenteEmail: 'nao-responda@exemplo.local',
    unidades: UNIDADES_FICTICIAS,
  },
  {
    codigo: 'modelo',
    nome: 'Instituição Exemplo B',
    nomeCompleto: 'Instituição Exemplo B (fictícia)',
    dominio: 'exemplo.local',
    enderecos: [],
    situacao: 'ativa',
    planilhas: {},
    administradoresIniciais: [],
    remetenteEmail: 'nao-responda@exemplo.local',
    unidades: UNIDADES_FICTICIAS,
  },
  {
    codigo: 'vencida',
    nome: 'Instituição Exemplo C',
    nomeCompleto: 'Instituição Exemplo C (fictícia)',
    dominio: 'exemplo.local',
    enderecos: [],
    situacao: 'ativa',
    planilhas: {},
    administradoresIniciais: [],
    remetenteEmail: 'nao-responda@exemplo.local',
    unidades: UNIDADES_FICTICIAS,
  },
];

/** Remove espaços, quebras de linha e aspas que costumam vir junto ao colar valores. */
function limpo(valor: string | undefined): string | undefined {
  const v = valor?.trim().replace(/^["']|["']$/g, '').trim();
  return v ? v : undefined;
}

function json(nome: string, valor: string | undefined): unknown {
  if (!valor) return undefined;
  try {
    return JSON.parse(valor);
  } catch {
    throw new ErroConfiguracao(`A variável ${nome} não é um JSON válido.`);
  }
}

function faltas(r: z.ZodSafeParseError<unknown>, prefixo = '') {
  return r.error.issues.map((i) => (i.code === 'invalid_format' ? i.message : `${prefixo}${i.path.join('.')}` || i.message)).join('; ');
}

export function lerConfigGeral(env: Record<string, string | undefined> = process.env): ConfigGeral {
  if (env.MODO_DEMONSTRACAO === '1' || !env.GOOGLE_CONTA_SERVICO) {
    return { modo: 'demonstracao', segredoSessao: 'demonstracao-somente-dados-ficticios-000', instituicoes: INSTITUICOES_DEMONSTRACAO, rede: REDE_DEMONSTRACAO };
  }
  const r = esquemaGeral.safeParse({
    contaServico: json('GOOGLE_CONTA_SERVICO', env.GOOGLE_CONTA_SERVICO),
    googleClientId: limpo(env.GOOGLE_CLIENT_ID),
    segredoSessao: limpo(env.SESSAO_SEGREDO),
  });
  if (!r.success) throw new ErroConfiguracao(`Configuração de produção incompleta ou inválida: ${faltas(r)}.`);
  const rede = lerRede(env);
  // As instituições vêm só do cadastro da rede, no banco da Operadora (ADR-042).
  return { modo: 'producao', ...r.data, rede, instituicoes: [] };
}

/** A configuração do ponto de vista de uma instituição. */
export function configDaInstituicao(geral: ConfigGeral, inst: Instituicao): Config {
  if (geral.modo === 'demonstracao') return { modo: 'demonstracao', dominio: inst.dominio, segredoSessao: geral.segredoSessao };
  return {
    modo: 'producao',
    contaServico: geral.contaServico,
    googleClientId: geral.googleClientId,
    segredoSessao: geral.segredoSessao,
    dominio: inst.dominio,
    planilhas: inst.planilhas,
    administradoresIniciais: inst.administradoresIniciais,
  };
}

/**
 * Qual instituição atende este endereço. Com uma instituição só, ela atende
 * qualquer endereço (como antes). Na demonstração, vale a escolha da pessoa.
 * Endereço desconhecido: null (a tela explica, sem mostrar dados).
 */
export function acharInstituicao(
  geral: { modo: ConfigGeral['modo']; instituicoes: readonly Instituicao[] },
  host: string | null,
  escolhaDemonstracao?: string,
): Instituicao | null {
  if (geral.modo === 'demonstracao') return geral.instituicoes.find((i) => i.codigo === escolhaDemonstracao) ?? geral.instituicoes[0] ?? null;
  if (geral.instituicoes.length === 1) return geral.instituicoes[0];
  const h = (host ?? '').toLowerCase().replace(/:\d+$/, '');
  return geral.instituicoes.find((i) => i.enderecos.includes(h)) ?? null;
}
