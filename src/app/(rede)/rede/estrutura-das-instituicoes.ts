import 'server-only';
import { conferirInstituicao, type LinhaInstituicao } from '@/nucleo/rede/rede';
import { ErroArmazenamento } from '@/nucleo/armazenamento/armazenamento';
import { ESTRUTURA_DOS_MODULOS } from '@/plataforma/registro-modulos';
import type { administradorDaRedeLogado } from '@/plataforma/sessao-rede';
import { bancoDaInstituicao } from './planilhas-da-instituicao';

type Adm = NonNullable<Awaited<ReturnType<typeof administradorDaRedeLogado>>>;

/** O que falta em uma instituição, para o aviso "Estrutura desatualizada" na lista da rede. */
export interface AvisoDeEstrutura {
  desatualizada: boolean;
  faltas: string[];
}

const guardados = new Map<string, { em: number; valor: Promise<AvisoDeEstrutura> }>();

/** Guarda por 2 minutos, para não acordar o banco de cada instituição a cada página; preparar limpa. */
export function avisoDeEstrutura(adm: Adm, i: LinhaInstituicao): Promise<AvisoDeEstrutura> {
  const atual = guardados.get(i.codigo);
  if (atual && Date.now() - atual.em <= 120_000) return atual.valor;
  const valor = calcular(adm, i);
  guardados.set(i.codigo, { em: Date.now(), valor });
  return valor;
}

export function esquecerAvisosDeEstrutura(codigo: string) {
  guardados.delete(codigo);
}

async function calcular(adm: Adm, i: LinhaInstituicao): Promise<AvisoDeEstrutura> {
  try {
    const banco = await bancoDaInstituicao(adm, i);
    const c = await conferirInstituicao(adm.autorizador, banco, i, ESTRUTURA_DOS_MODULOS, adm.app.pastas);
    const faltas: string[] = [];
    if (c.anexos?.situacao === 'sera_criada') faltas.push('falta criar a pasta de anexos');
    if (c.estrutura === 'nao_preparada') faltas.push(banco ? 'falta a configuração inicial' : 'banco ainda não criado');
    if (c.estrutura === 'desatualizada') faltas.push('faltam perfis ou permissões');
    if (c.estrutura === 'sem_acesso') faltas.push('sem acesso ao banco');
    return { desatualizada: faltas.length > 0, faltas };
  } catch (erro) {
    if (!(erro instanceof ErroArmazenamento)) throw erro;
    return { desatualizada: true, faltas: [erro.message] };
  }
}
