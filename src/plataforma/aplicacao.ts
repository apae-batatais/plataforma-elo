/**
 * Monta a camada de aplicação de cada instituição: configuração + armazenamento
 * + catálogo de planilhas. Cada instituição tem o próprio armazenamento: nada é
 * compartilhado entre elas (ADR-012). Somente servidor.
 */
import 'server-only';
import type { Armazenamento } from '@/nucleo/armazenamento/armazenamento';
import type { Planilhas } from '@/nucleo/armazenamento/tabela';
import { ErroArmazenamento } from '@/nucleo/armazenamento/armazenamento';
import { ArquivosGoogleDrive, ArquivosMemoria, type ArmazenamentoArquivos } from '@/nucleo/armazenamento/arquivos';
import { ArmazenamentoMemoria } from '@/nucleo/armazenamento/memoria';
import { idsPrevisiveis } from '@/nucleo/armazenamento/ids-previsiveis';
import { ArmazenamentoGooglePlanilhas } from '@/nucleo/armazenamento/google-planilhas';
import { ArmazenamentoHibrido, ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { ErroBancoDesatualizado } from '@/nucleo/banco/banco';
import { decifrarConexao } from '@/nucleo/banco/conexao';
import { migracoesPendentes } from '@/nucleo/banco/migracoes';
import { criarBancoNeon } from '@/nucleo/banco/neon';
import { criarBancoPglite } from '@/nucleo/banco/pglite';
import { configDaInstituicao, type Config, type ConfigGeral, type Instituicao } from '@/nucleo/config';
import { prepararEstrutura } from '@/nucleo/estrutura/preparar';
import { popularDadosFicticios } from '@/nucleo/estrutura/dados-ficticios';
import { ESTRUTURA_DOS_MODULOS, PLANILHAS_NO_BANCO_DA_PLATAFORMA, popularDemonstracaoDosModulos, TABELAS_DOS_MODULOS, TABELAS_NO_BANCO } from '@/plataforma/registro-modulos';
import { popularTalentosFicticio } from '@/modulos/talentos';
import type { EnviadorDeEmail } from '@/nucleo/email/email';
import { enviadorDaInstituicao } from './email';
import { configGeral, instituicaoAtual } from './instituicao';
import { instituicoesDoElo } from './rede';

export interface Aplicacao {
  config: Config;
  instituicao: Instituicao;
  /** O Elo atende uma instituição só (sessões antigas, sem instituição, continuam valendo). */
  unica: boolean;
  planilhas: Planilhas;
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
  return aplicacaoDa(geral, inst, (await instituicoesDoElo(geral)).length === 1);
}

/**
 * Chave da aplicação guardada em memória: qualquer mudança no cadastro da instituição
 * (planilhas, banco, administradores iniciais, domínio, unidades...) monta a aplicação de novo.
 */
export function chaveDaAplicacao(geral: ConfigGeral, inst: Instituicao, unica: boolean): string {
  return `${geral.modo}:${unica}:${JSON.stringify(inst)}`;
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
    const chaves = ['nucleo', 'auditoria', ...new Set(TABELAS_DOS_MODULOS.map((t) => t.planilha))];
    // ids previsíveis: todas as cópias do servidor montam a demonstração com os mesmos ids.
    // O Núcleo ("nucleo" e "auditoria") fica no banco (PGlite, ADR-042); os módulos que já trocaram (Conhecimento) também; os outros ficam em memória até a entrega deles.
    const nucleo = new ArmazenamentoNucleoBanco(await criarBancoPglite(), TABELAS_NO_BANCO);
    const planilhas: Planilhas = { armazenamento: new ArmazenamentoHibrido(nucleo, new ArmazenamentoMemoria(chaves), PLANILHAS_NO_BANCO_DA_PLATAFORMA), idDe: (c) => c, novoId: idsPrevisiveis(inst.codigo) };
    await prepararEstrutura(planilhas, ESTRUTURA_DOS_MODULOS, 'sistema', inst.unidades);
    await popularDadosFicticios(planilhas);
    await popularDemonstracaoDosModulos(planilhas);
    await popularTalentosFicticio(planilhas);
    return { ...base, planilhas, arquivos: new ArquivosMemoria((codigo) => `/arquivos/envio/${codigo}`) };
  }

  const { JWT } = await import('google-auth-library');
  const cliente = new JWT({
    email: config.contaServico.client_email,
    key: config.contaServico.private_key,
    // Drive: só para a pasta de anexos (unidade compartilhada) que a instituição compartilhou com a conta de serviço.
    scopes: ['https://www.googleapis.com/auth/spreadsheets', 'https://www.googleapis.com/auth/drive'],
  });
  const token = async () => {
    const { token } = await cliente.getAccessToken();
    if (!token) throw new Error('Não foi possível obter acesso às planilhas com a conta de serviço.');
    return token;
  };
  const google = new ArmazenamentoGooglePlanilhas(token);
  const ids = config.planilhas;

  // Instituição com banco criado (ADR-042): o Núcleo vive no Postgres; os módulos seguem nas planilhas até a entrega deles.
  // Banco atrás do código (migração pendente): o site pede para tentar de novo, em vez de errar no meio da tela (regra 7).
  let nucleoNoBanco = false;
  let armazenamento: Armazenamento = google;
  if (inst.bancoConexao) {
    const banco = criarBancoNeon(decifrarConexao(inst.codigo, inst.bancoConexao));
    if ((await migracoesPendentes(banco)).length > 0) {
      await banco.fechar().catch(() => undefined);
      throw new ErroBancoDesatualizado();
    }
    armazenamento = new ArmazenamentoHibrido(new ArmazenamentoNucleoBanco(banco, TABELAS_NO_BANCO), google, PLANILHAS_NO_BANCO_DA_PLATAFORMA);
    nucleoNoBanco = true;
  }
  return {
    ...base,
    // A pasta de anexos fica no mesmo cadastro das planilhas, com a chave "anexos".
    arquivos: ids.anexos ? new ArquivosGoogleDrive(token, ids.anexos) : null,
    planilhas: {
      armazenamento,
      idDe: (chave) => {
        if (nucleoNoBanco && PLANILHAS_NO_BANCO_DA_PLATAFORMA.includes(chave)) return chave;
        const id = ids[chave];
        if (!id) {
          throw new ErroArmazenamento(
            `A planilha "${chave}" da ${inst.nome} não está cadastrada na configuração. Crie a planilha em branco no Drive da instituição, compartilhe com a conta de serviço, acrescente "${chave}":"<id da planilha>" nas planilhas da instituição e publique de novo.`,
          );
        }
        return id;
      },
    },
  };
}
