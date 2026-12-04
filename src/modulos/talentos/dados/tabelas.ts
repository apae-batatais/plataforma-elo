/**
 * Tabelas do módulo Talentos, no banco da instituição (schema `talentos`, ADR-042). Criadas pela
 * migração `0004_talentos.sql`; aqui ficam só as declarações (esquema e sigilo) que o armazenamento usa.
 * Não entram em "Preparar estrutura": não existe versão do Talentos em planilha.
 */
import { z } from 'zod';
import { booleano, dataOpcional, definirTabela, texto, textoOpcional } from '@/nucleo/armazenamento/tabela';
import { NIVEIS, SITUACOES_FORMACAO, TIPOS_DE_ARQUIVO, TIPOS_DE_TOKEN } from '../dominio/regras';

export const PLANILHA_TALENTOS = 'talentos';

const inteiro = () => z.preprocess((v) => (v === undefined || v === null || v === '' ? undefined : Number(v)), z.number().int());

export const Candidatos = definirTabela({
  planilha: PLANILHA_TALENTOS,
  aba: 'Candidatos',
  esquema: z.object({
    nome: texto(),
    /** Vazio só depois da anonimização. */
    email: textoOpcional(),
    senha_hash: textoOpcional(),
    confirmado: booleano(),
    ultima_atividade_em: texto(),
    anonimizado_em: textoOpcional(),
  }),
  sigilo: { nome: 'pessoal', email: 'sensivel', senha_hash: 'sensivel' },
});

export const TokensCandidato = definirTabela({
  planilha: PLANILHA_TALENTOS,
  aba: 'TokensCandidato',
  esquema: z.object({
    candidato_id: texto(),
    tipo: z.enum(TIPOS_DE_TOKEN),
    token_hash: texto(),
    expira_em: texto(),
    usado_em: textoOpcional(),
  }),
  sigilo: { token_hash: 'sensivel' },
});

export const Curriculos = definirTabela({
  planilha: PLANILHA_TALENTOS,
  aba: 'Curriculos',
  esquema: z.object({ candidato_id: texto(), resumo: textoOpcional(), telefone: textoOpcional(), cidade: textoOpcional() }),
  sigilo: { resumo: 'pessoal', telefone: 'pessoal', cidade: 'pessoal' },
});

export const Formacoes = definirTabela({
  planilha: PLANILHA_TALENTOS,
  aba: 'Formacoes',
  esquema: z.object({
    candidato_id: texto(),
    curso: textoOpcional(),
    instituicao_ensino: textoOpcional(),
    nivel: z.enum(NIVEIS),
    situacao: z.enum(SITUACOES_FORMACAO),
    inicio: dataOpcional(),
    fim: dataOpcional(),
  }),
  sigilo: { curso: 'pessoal', instituicao_ensino: 'pessoal' },
});

export const Experiencias = definirTabela({
  planilha: PLANILHA_TALENTOS,
  aba: 'Experiencias',
  esquema: z.object({
    candidato_id: texto(),
    empresa: textoOpcional(),
    cargo: textoOpcional(),
    atividades: textoOpcional(),
    inicio: dataOpcional(),
    fim: dataOpcional(),
  }),
  sigilo: { empresa: 'pessoal', cargo: 'pessoal', atividades: 'pessoal' },
});

export const ArquivosCurriculo = definirTabela({
  planilha: PLANILHA_TALENTOS,
  aba: 'ArquivosCurriculo',
  esquema: z.object({
    candidato_id: texto(),
    /** Código do arquivo no Drive (nunca vai ao navegador). Vazio depois de `apagado_em`. */
    drive_id: textoOpcional(),
    nome_original: textoOpcional(),
    tipo: z.enum(TIPOS_DE_ARQUIVO),
    tamanho_bytes: inteiro(),
    enviado_em: texto(),
    apagado_em: textoOpcional(),
  }),
  sigilo: { drive_id: 'pessoal', nome_original: 'pessoal' },
});

export const TABELAS_TALENTOS = [Candidatos, TokensCandidato, Curriculos, Formacoes, Experiencias, ArquivosCurriculo] as const;

