/**
 * Apoio comum do processo seletivo (T3): as etapas de uma vaga e o escopo de quem a coordena.
 * Toda vaga tem a etapa fixa "Questionário" antes de qualquer etapa do modelo (regra 17).
 */
import type { Autorizador } from '@/nucleo/acesso/autorizador';
import type { Planilhas, Registro } from '@/nucleo/armazenamento/tabela';
import { lerTabela } from '@/nucleo/armazenamento/tabela';
import { EtapasDoModelo, Vagas } from '../dados/tabelas';
import { ETAPA_QUESTIONARIO } from '../dominio/regras';

export const PERMISSAO_MODELOS = 'talentos.modelos_etapas.gerenciar';
export const PERMISSAO_VAGAS = 'talentos.vagas.gerenciar';
export const PERMISSAO_VER_TODAS = 'talentos.candidaturas.ver_todas';
export const PERMISSAO_AVANCAR = 'talentos.candidaturas.avancar';

export type RegVaga = Registro<typeof Vagas.esquema>;
export interface EtapaDaVaga {
  ordem: number;
  nome: string;
}

/** "Questionário" e depois as etapas ativas do modelo, em ordem. Vaga do banco de talentos tem só o questionário. */
export async function etapasDaVaga(p: Planilhas, vaga: RegVaga): Promise<EtapaDaVaga[]> {
  const base: EtapaDaVaga[] = [{ ...ETAPA_QUESTIONARIO }];
  if (!vaga.modelo_etapas_id) return base;
  const etapas = (await lerTabela(p, EtapasDoModelo)).ativos().filter((e) => e.modelo_id === vaga.modelo_etapas_id);
  return [...base, ...etapas.sort((a, b) => Number(a.posicao) - Number(b.posicao)).map((e) => ({ ordem: Number(e.posicao), nome: e.nome }))];
}

/**
 * O coordenador da vaga é quem tem a permissão no serviço ou na área dela (mesmo escopo da Coordenação de
 * serviço nos outros módulos); atribuição global vale para qualquer vaga.
 */
export function temPermissaoNaVaga(quem: Autorizador, permissao: string, vaga: Pick<RegVaga, 'area' | 'servico'>): boolean {
  if (quem.temPermissao(permissao)) return true;
  if (vaga.servico && quem.temPermissao(permissao, { tipo: 'servico', codigo: vaga.servico })) return true;
  if (vaga.area && quem.temPermissao(permissao, { tipo: 'area', codigo: vaga.area })) return true;
  return false;
}

/** Vê a vaga e seus candidatos: "ver todas" (global) ou "avançar" no escopo dela. */
export const podeVerCandidatosDaVaga = (quem: Autorizador, vaga: Pick<RegVaga, 'area' | 'servico'>) =>
  quem.temPermissao(PERMISSAO_VER_TODAS) || temPermissaoNaVaga(quem, PERMISSAO_AVANCAR, vaga);

export const podeAvancarNaVaga = (quem: Autorizador, vaga: Pick<RegVaga, 'area' | 'servico'>) => temPermissaoNaVaga(quem, PERMISSAO_AVANCAR, vaga);
