/**
 * Composição da plataforma: a lista de módulos ativos.
 *
 * Este é o ÚNICO lugar (junto com as rotas em src/app) que conhece os
 * módulos. Para ativar um app novo, importe aqui o manifesto e as tabelas
 * dele. A validação roda ao carregar: um manifesto inconsistente impede o
 * app de subir, em vez de falhar escondido em produção.
 */
import type { z } from 'zod';
import type { DefinicaoTabela } from '@/nucleo/dados/tabela';
import type { Manifesto } from '@/nucleo/modulos/manifesto';
import { validarRegistro } from '@/nucleo/modulos/registro';

import type { EstruturaDosModulos } from '@/nucleo/estrutura/preparar';
import { manifesto as orcamento, popularCedidosFicticia, popularFolhaFicticia, popularHistoricoFicticia, popularPlanoContasFicticio, popularPrevisaoFicticia, popularRealizadoFicticio, popularReservaFicticia, popularTesourariaFicticia, TABELAS_ORCAMENTO } from '@/modulos/orcamento';
import { manifesto as conhecimento, popularConhecimentoFicticio, TABELAS_CONHECIMENTO } from '@/modulos/conhecimento';
import { manifesto as comunicacao, popularComunicacaoFicticia, TABELAS_COMUNICACAO } from '@/modulos/comunicacao';
import { manifesto as requisicoes, lerFeriadosAntigos, popularRequisicoesFicticias, TABELAS_REQUISICOES } from '@/modulos/requisicoes';
import { manifesto as parcerias, popularParceriasFicticias, TABELAS_PARCERIAS } from '@/modulos/parcerias';
import { manifesto as avaliacao, popularAplicacoesFicticias, popularAvaliacoesFicticias, TABELAS_AVALIACAO } from '@/modulos/avaliacao';
import { manifesto as educacao, popularEducacaoFicticia, TABELAS_EDUCACAO } from '@/modulos/educacao';
import { manifesto as projetos, popularProjetosFicticios, TABELAS_PROJETOS } from '@/modulos/projetos';
import { manifesto as saude, popularSaudeFicticia, TABELAS_SAUDE } from '@/modulos/saude';
import { manifesto as talentos, TABELAS_TALENTOS } from '@/modulos/talentos';
import { PLANILHAS_NO_BANCO } from '@/nucleo/banco/armazenamento-banco';
import { TABELAS_DO_NUCLEO } from '@/nucleo/estrutura/tabelas';
import { FAMILIAS } from './familias';
import type { Dados } from '@/nucleo/dados/tabela';

export const MODULOS: readonly Manifesto[] = [orcamento, parcerias, requisicoes, comunicacao, avaliacao, saude, educacao, projetos, conhecimento, talentos];

/** Tabelas (abas) de todos os módulos ativos, usadas por "Aplicar atualização". */
export const TABELAS_DOS_MODULOS: readonly DefinicaoTabela<z.ZodObject>[] = [...TABELAS_ORCAMENTO, ...TABELAS_PARCERIAS, ...TABELAS_REQUISICOES, ...TABELAS_COMUNICACAO, ...TABELAS_AVALIACAO, ...TABELAS_SAUDE, ...TABELAS_EDUCACAO, ...TABELAS_PROJETOS, ...TABELAS_CONHECIMENTO] as DefinicaoTabela<z.ZodObject>[];

/**
 * Módulos que já guardam os dados no banco (ADR-042): cada entrega de módulo acrescenta o seu aqui.
 * As tabelas deles vêm das mesmas declarações (`definirTabela`), agora criadas pelas migrações.
 */
export const MODULOS_NO_BANCO = ['avaliacao_assistencia', 'avaliacao_educacao', 'avaliacao_saude', 'comunicacao', 'conhecimento', 'orcamento', 'orcamento_execucao', 'orcamento_folha', 'parcerias', 'projetos', 'requisicoes', 'talentos'] as const;

/** Planilhas lógicas que moram no banco: o Núcleo e os módulos que já trocaram. */
export const PLANILHAS_NO_BANCO_DA_PLATAFORMA: readonly string[] = [...PLANILHAS_NO_BANCO, ...MODULOS_NO_BANCO];

/** Declarações das tabelas que o armazenamento do banco conhece (Núcleo e módulos que já trocaram). */
export const TABELAS_NO_BANCO: readonly unknown[] = [
  ...TABELAS_DO_NUCLEO,
  ...TABELAS_AVALIACAO,
  ...TABELAS_COMUNICACAO,
  ...TABELAS_CONHECIMENTO,
  ...TABELAS_EDUCACAO,
  ...TABELAS_ORCAMENTO,
  ...TABELAS_PARCERIAS,
  ...TABELAS_PROJETOS,
  ...TABELAS_REQUISICOES,
  ...TABELAS_SAUDE,
  ...TABELAS_TALENTOS,
];

/** Abas, perfis e permissões que os módulos acrescentam em "Aplicar atualização". */
export const ESTRUTURA_DOS_MODULOS: EstruturaDosModulos = {
  tabelas: TABELAS_DOS_MODULOS,
  perfis: MODULOS.flatMap((m) => m.perfis),
  permissoes: MODULOS.flatMap((m) => Object.entries(m.permissoesPorPerfil).flatMap(([perfil, lista]) => lista.map((permissao) => ({ perfil, permissao })))),
  permissoesRetiradas: MODULOS.flatMap((m) =>
    Object.entries(m.permissoesRetiradas).flatMap(([perfil, lista]) => lista.map((permissao) => ({ perfil, permissao }))),
  ),
  // Só enquanto o app Requisições estiver ativo: copia os feriados que ele guardava na aba própria.
  feriadosAntigos: { planilha: 'requisicoes', ler: lerFeriadosAntigos },
};

/** Dados fictícios dos módulos, gravados só na demonstração (em memória). */
export async function popularDemonstracaoDosModulos(p: Dados): Promise<void> {
  await popularFolhaFicticia(p);
  await popularPrevisaoFicticia(p);
  await popularPlanoContasFicticio(p);
  await popularTesourariaFicticia(p);
  await popularRealizadoFicticio(p);
  await popularReservaFicticia(p);
  await popularCedidosFicticia(p);
  await popularHistoricoFicticia(p);
  await popularParceriasFicticias(p);
  await popularRequisicoesFicticias(p);
  await popularComunicacaoFicticia(p);
  await popularAvaliacoesFicticias(p);
  await popularAplicacoesFicticias(p);
  await popularSaudeFicticia(p);
  await popularEducacaoFicticia(p);
  await popularProjetosFicticios(p);
  await popularConhecimentoFicticio(p);
}

validarRegistro(MODULOS, Object.keys(FAMILIAS));
