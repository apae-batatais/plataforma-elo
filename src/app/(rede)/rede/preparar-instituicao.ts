import 'server-only';
import {
  garantirPastaDeAnexos,
  ErroRede,
  prepararEstruturaDaInstituicao,
  type LinhaInstituicao,
  type PreparacaoInstituicao,
  type ResultadoDaPasta,
} from '@/nucleo/rede/rede';
import { esquecerSituacaoDaEstruturaDe } from '@/plataforma/estrutura';
import { ESTRUTURA_DOS_MODULOS } from '@/plataforma/registro-modulos';
import type { administradorDaRedeLogado } from '@/plataforma/sessao-rede';
import { esquecerAvisosDeEstrutura } from './estrutura-das-instituicoes';
import { bancoDaInstituicao } from './planilhas-da-instituicao';

type Adm = NonNullable<Awaited<ReturnType<typeof administradorDaRedeLogado>>>;

export interface ResultadoDaPreparacao {
  pasta: ResultadoDaPasta | null;
  estrutura: PreparacaoInstituicao;
}

/**
 * Aplica a atualização do Elo em uma instituição: com pasta, primeiro cria (ou acha) a pasta de anexos e grava o
 * ID no cadastro; depois grava, no banco dela, a configuração inicial (perfis, permissões, áreas e unidades).
 */
export async function prepararInstituicao(adm: Adm, i: LinhaInstituicao): Promise<ResultadoDaPreparacao> {
  try {
    let inst = i;
    let pasta: ResultadoDaPasta | null = null;
    if (i.pasta) {
      pasta = await garantirPastaDeAnexos(adm.app.planilhas, adm.autorizador, adm.app.pastas, i, { id: i.id, versao: i.versao });
      inst = { ...i, ...pasta.inst, versao: pasta.versao };
    }
    const banco = await bancoDaInstituicao(adm, inst);
    if (!banco) throw new ErroRede(`${inst.nome}: o banco ainda não foi criado ou espera "Atualizar banco". Resolva isso antes de aplicar a atualização.`);
    const estrutura = await prepararEstruturaDaInstituicao(adm.app.planilhas, adm.autorizador, banco, inst, ESTRUTURA_DOS_MODULOS, i.id);
    return { pasta, estrutura };
  } finally {
    esquecerSituacaoDaEstruturaDe(i.codigo);
    esquecerAvisosDeEstrutura(i.codigo);
  }
}

/** Só a pasta de anexos (ao salvar o cadastro): o banco da instituição pode nem existir ainda. */
export async function prepararPasta(adm: Adm, i: LinhaInstituicao): Promise<ResultadoDaPasta> {
  return garantirPastaDeAnexos(adm.app.planilhas, adm.autorizador, adm.app.pastas, i, { id: i.id, versao: i.versao });
}

export function resumoDaPasta(pasta: ResultadoDaPasta): string {
  if (pasta.falhas.length) return `Não deu certo: ${pasta.falhas.map((x) => `${x.nome} (${x.motivo})`).join('; ')}.`;
  return pasta.criadas.length ? 'Pasta de anexos criada.' : 'A pasta de anexos já existia.';
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** O resultado em português simples, para a Administração da rede. */
export function resumoDaPreparacao(r: ResultadoDaPreparacao): string {
  const { pasta, estrutura } = r;
  const partes: string[] = [];
  if (pasta) {
    if (pasta.criadas.length) partes.push('Pasta de anexos criada.');
    if (pasta.jaExistiam.length) partes.push('A pasta de anexos já existia.');
    if (pasta.falhas.length) partes.push(`Não deu certo: ${pasta.falhas.map((x) => `${x.nome} (${x.motivo})`).join('; ')}.`);
  }
  partes.push(
    estrutura.registrosIniciais === 0
      ? 'A configuração já estava em dia.'
      : `Configuração gravada: ${plural(estrutura.registrosIniciais, 'registro inicial', 'registros iniciais')}.`,
  );
  return partes.join(' ');
}
