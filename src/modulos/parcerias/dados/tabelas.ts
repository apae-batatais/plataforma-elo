/**
 * Abas do módulo Parcerias, na planilha própria "parcerias". Sem dados pessoais:
 * valores de termos, vagas e equipe por função (sem nomes).
 */
import { z } from 'zod';
import { booleano, dataOpcional, definirTabela, numeroOpcional, texto, textoOpcional, type Registro } from '@/nucleo/dados/tabela';
import { FONTES_NUMERO, TIPOS_APORTE, TIPOS_INSTRUMENTO } from '../dominio/termos';

export const PLANILHA_PARCERIAS = 'parcerias';

const vazio = (v: unknown) => v === undefined || v === null || v === '';
const numero = () => z.preprocess((v) => (vazio(v) ? undefined : typeof v === 'number' ? v : Number(String(v).replace(',', '.'))), z.number());
const data = () => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'data no formato AAAA-MM-DD');
const mes = () => z.string().regex(/^\d{4}-\d{2}$/, 'mês no formato AAAA-MM');

export const Termos = definirTabela({
  schema: PLANILHA_PARCERIAS,
  tabela: 'Termos',
  esquema: z.object({
    parceiro: texto(),
    /** Opcionais só enquanto `rascunho` (vindo de um projeto, ADR-023): o Financeiro completa. */
    numero: textoOpcional(),
    objeto: textoOpcional(),
    tipo: z.preprocess((v) => (vazio(v) ? null : v), z.enum(TIPOS_INSTRUMENTO).nullable()),
    tipo_descricao: textoOpcional(),
    inicio: z.preprocess((v) => (vazio(v) ? null : v), data().nullable()),
    fim: z.preprocess((v) => (vazio(v) ? null : v), data().nullable()),
    situacao: z.enum(['em_vigor', 'encerrado', 'rascunho']),
    unidade_meta: textoOpcional(),
    recursos_proprios: numeroOpcional(),
    limite_ocupacao: numeroOpcional(),
    /** Projeto que originou o rascunho (cópia do id e do código; só leitura). */
    projeto_origem_id: textoOpcional(),
    projeto_origem_codigo: textoOpcional(),
  }),
});

export const TermoServicos = definirTabela({
  schema: PLANILHA_PARCERIAS,
  tabela: 'TermoServicos',
  esquema: z.object({
    termo_id: texto(),
    servico: texto(),
    inicio: dataOpcional(),
    fim: dataOpcional(),
    vagas_oferecidas: numeroOpcional(),
    vagas_custeadas: numeroOpcional(),
  }),
});

export const TermoFontes = definirTabela({
  schema: PLANILHA_PARCERIAS,
  tabela: 'TermoFontes',
  esquema: z.object({
    termo_id: texto(),
    nome: texto(),
    forma: z.enum(['global', 'per_capita']),
    valor_inicial: numeroOpcional(),
    per_capita: numeroOpcional(),
    periodicidade: z.preprocess((v) => (vazio(v) ? null : v), z.enum(['mensal', 'anual']).nullable()),
    cronograma: z.enum(['iguais', 'digitado']),
    recursos_proprios: numeroOpcional(),
    permite_remanejar: booleano(),
  }),
});

export const TermoFonteParcelas = definirTabela({
  schema: PLANILHA_PARCERIAS,
  tabela: 'TermoFonteParcelas',
  esquema: z.object({ fonte_id: texto(), mes: mes(), valor: numero() }),
});

export const TermoFonteCategorias = definirTabela({
  schema: PLANILHA_PARCERIAS,
  tabela: 'TermoFonteCategorias',
  esquema: z.object({
    fonte_id: texto(),
    categoria: texto(),
    /** "Valor da parceria" na tela. */
    valor: numero(),
    /** Recurso próprio que entra nesta categoria (#407); linhas antigas valem 0. */
    contrapartida: z.preprocess((v) => (vazio(v) ? 0 : typeof v === 'number' ? v : Number(String(v).replace(',', '.'))), z.number()),
  }),
});

export const Aportes = definirTabela({
  schema: PLANILHA_PARCERIAS,
  tabela: 'Aportes',
  esquema: z.object({
    termo_id: texto(),
    fonte_id: texto(),
    tipo: z.enum(TIPOS_APORTE),
    registrado_em: data(),
    inicio: data(),
    fim: data(),
    valor: numero(),
    cronograma: z.enum(['iguais', 'digitado']),
    categoria: textoOpcional(),
    descricao: textoOpcional(),
  }),
});

export const AporteParcelas = definirTabela({
  schema: PLANILHA_PARCERIAS,
  tabela: 'AporteParcelas',
  esquema: z.object({ aporte_id: texto(), mes: mes(), valor: numero() }),
});

export const TermoEquipe = definirTabela({
  schema: PLANILHA_PARCERIAS,
  tabela: 'TermoEquipe',
  esquema: z.object({ termo_id: texto(), funcao: texto(), pessoas: numero(), horas_semanais: numero() }),
});

export const Metas = definirTabela({
  schema: PLANILHA_PARCERIAS,
  tabela: 'Metas',
  esquema: z.object({
    termo_id: texto(),
    servico: textoOpcional(),
    descricao: texto(),
    unidade: texto(),
    quantidade: numeroOpcional(),
    quantidade_texto: textoOpcional(),
    /** De onde vem o número de "hoje": à mão (padrão) ou do cadastro de pessoas (ADR-023). */
    fonte_numero: z.preprocess((v) => (vazio(v) ? 'manual' : v), z.enum(FONTES_NUMERO)),
  }),
});

export const TABELAS_PARCERIAS = [
  Termos,
  TermoServicos,
  TermoFontes,
  TermoFonteParcelas,
  TermoFonteCategorias,
  Aportes,
  AporteParcelas,
  TermoEquipe,
  Metas,
] as const;

export type RegTermo = Registro<typeof Termos.esquema>;
export type RegTermoServico = Registro<typeof TermoServicos.esquema>;
export type RegFonte = Registro<typeof TermoFontes.esquema>;
export type RegParcela = Registro<typeof TermoFonteParcelas.esquema>;
export type RegCategoria = Registro<typeof TermoFonteCategorias.esquema>;
export type RegAporte = Registro<typeof Aportes.esquema>;
export type RegAporteParcela = Registro<typeof AporteParcelas.esquema>;
export type RegEquipe = Registro<typeof TermoEquipe.esquema>;
export type RegMeta = Registro<typeof Metas.esquema>;
