/**
 * Monta a camada de aplicação de cada instituição: configuração + armazenamento
 * + catálogo de planilhas. Cada instituição tem o próprio armazenamento: nada é
 * compartilhado entre elas (ADR-012). Somente servidor.
 */
import 'server-only';
import type { Armazenamento } from '@/nucleo/armazenamento/armazenamento';
import type { Dados } from '@/nucleo/dados/tabela';
import { ArquivosGoogleDrive, ArquivosMemoria, type ArmazenamentoArquivos } from '@/nucleo/armazenamento/arquivos';
import { idsPrevisiveis } from '@/nucleo/armazenamento/ids-previsiveis';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { ErroBancoAusente, ErroBancoDesatualizado } from '@/nucleo/banco/banco';
import { decifrarConexao } from '@/nucleo/banco/conexao';
import { migracoesPendentes } from '@/nucleo/banco/migracoes';
import { criarBancoNeon } from '@/nucleo/banco/neon';
import { criarBancoPglite } from '@/nucleo/banco/pglite';
import { configDaInstituicao, type Config, type ConfigGeral, type Instituicao } from '@/nucleo/config';
import { prepararEstrutura } from '@/nucleo/estrutura/preparar';
import { popularDadosFicticios } from '@/nucleo/estrutura/dados-ficticios';
import { ESTRUTURA_DOS_MODULOS, popularDemonstracaoDosModulos, TABELAS_NO_BANCO } from '@/plataforma/registro-modulos';
import { popularTalentosFicticio } from '@/modulos/talentos';
import type { EnviadorDeEmail } from '@/nucleo/email/email';
import { desligadosPorPlano, lembrarDesligados } from './apps-liberados';
import { enviadorDaInstituicao } from './email';
import { configGeral, instituicaoAtual } from './instituicao';
import { instituicoesDoElo } from './rede';

export interface Aplicacao {
  config: Config;
  instituicao: Instituicao;
  /** O Elo atende uma instituição só (sessões antigas, sem instituição, continuam valendo). */
  unica: boolean;
  planilhas: Dados;
  /** Fotos e vídeos (ADR-014). Nulo enquanto a instituição não informar a pasta de anexos. */
  arquivos: ArmazenamentoArquivos | null;
  /** Envio de e-mail (ADR-027). Nulo enquanto a instituição não informar o e-mail de envio: os avisos dentro do Elo continuam. */
  email: EnviadorDeEmail | null;
}

const porInstituicao = new Map<string, Promise<Aplicacao>>();

/** A aplicação da instituição desta requisição. */
export async function obterAplicacao(): Promise<Aplicacao> {
  const inst = await instituicaoAtual();
  const geral = configGeral();
  const app = await aplicacaoDa(geral, inst, (await instituicoesDoElo(geral)).length === 1);
  // O plano pode mudar sem recriar a aplicação (que guarda o banco): os apps fora do plano vão junto das planilhas.
  lembrarDesligados(app.planilhas, desligadosPorPlano(inst.appsLiberados));
  return { ...app, instituicao: inst };
}

/**
 * Chave da aplicação guardada em memória: qualquer mudança no cadastro da instituição
 * (planilhas, banco, administradores iniciais, domínio, unidades...) monta a aplicação de novo.
 */
export function chaveDaAplicacao(geral: ConfigGeral, inst: Instituicao, unica: boolean): string {
  // O plano (apps liberados) não entra na chave: trocar de plano não pode recriar o banco da demonstração.
  const cadastro = { ...inst, appsLiberados: undefined };
  return `${geral.modo}:${unica}:${JSON.stringify(cadastro)}`;
}

export function aplicacaoDa(geral: ConfigGeral, inst: Instituicao, unica = geral.instituicoes.length === 1): Promise<Aplicacao> {
  const chave = chaveDaAplicacao(geral, inst, unica);
  let p = porInstituicao.get(chave);
  if (!p) {
    p = montar(geral, inst, unica).catch((erro) => {
      porInstituicao.delete(chave);
      throw erro;
    });
    porInstituicao.set(chave, p);
  }
  return p;
}

async function montar(geral: ConfigGeral, inst: Instituicao, unica: boolean): Promise<Aplicacao> {
  const config = configDaInstituicao(geral, inst);
  const base = { config, instituicao: inst, unica, email: enviadorDaInstituicao(geral, inst) };

  if (config.modo === 'demonstracao') {
    // Credenciais fictícias da demonstração precisam de uma chave de cifra; esta nunca protege dado real (regra 9).
    process.env.ELO_CHAVE_CREDENCIAIS ||= 'demonstracao-somente-dados-ficticios-chave-de-credenciais';
    // ids previsíveis: todas as cópias do servidor montam a demonstração com os mesmos ids.
    // Tudo na demonstração mora no PGlite (Postgres dentro do processo, ADR-042), com as mesmas migrações da produção.
    const armazenamentoDemo = new ArmazenamentoNucleoBanco(await criarBancoPglite(), TABELAS_NO_BANCO);
    const planilhas: Dados = { armazenamento: armazenamentoDemo, novoId: idsPrevisiveis(inst.codigo) };
    await prepararEstrutura(planilhas, ESTRUTURA_DOS_MODULOS, 'sistema', inst.unidades);
    await popularDadosFicticios(planilhas);
    await popularDemonstracaoDosModulos(planilhas);
    await popularTalentosFicticio(planilhas);
    return { ...base, planilhas, arquivos: new ArquivosMemoria((codigo) => `/arquivos/envio/${codigo}`) };
  }

  // Produção: os dados moram no banco da instituição (ADR-042). Sem banco criado, a Administração da rede cria na área da rede.
  if (!inst.bancoConexao) throw new ErroBancoAusente(inst.nome);
  // Banco atrás do código (migração pendente): o site pede para tentar de novo, em vez de errar no meio da tela (regra 7).
  const banco = criarBancoNeon(decifrarConexao(inst.codigo, inst.bancoConexao));
  if ((await migracoesPendentes(banco)).length > 0) {
    await banco.fechar().catch(() => undefined);
    throw new ErroBancoDesatualizado();
  }
  const armazenamento: Armazenamento = new ArmazenamentoNucleoBanco(banco, TABELAS_NO_BANCO);

  // O Google só serve à pasta de anexos (Drive) da instituição, quando ela informar a pasta.
  const ids = inst.planilhas;
  let arquivos: ArmazenamentoArquivos | null = null;
  if (ids.anexos) {
    const { JWT } = await import('google-auth-library');
    const cliente = new JWT({
      email: config.contaServico.client_email,
      key: config.contaServico.private_key,
      scopes: ['https://www.googleapis.com/auth/drive'],
    });
    const token = async () => {
      const { token } = await cliente.getAccessToken();
      if (!token) throw new Error('Não foi possível obter acesso ao Drive com a conta de serviço.');
      return token;
    };
    arquivos = new ArquivosGoogleDrive(token, ids.anexos);
  }
  return { ...base, arquivos, planilhas: { armazenamento } };
}
