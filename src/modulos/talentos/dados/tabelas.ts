/**
 * Tabelas do módulo Talentos, no banco da instituição (schema `talentos`, ADR-042). Criadas pela
 * migração `0005_talentos.sql`; aqui ficam só as declarações (esquema e sigilo) que o armazenamento usa.
 * Não entram em "Preparar estrutura": não existe versão do Talentos em planilha.
 */
import { z } from 'zod';
import { booleano, dataOpcional, definirTabela, texto, textoOpcional } from '@/nucleo/armazenamento/tabela';
import { NIVEIS, SITUACOES_DA_CANDIDATURA, SITUACOES_DA_VAGA, SITUACOES_FORMACAO, TIPOS_DE_ARQUIVO, TIPOS_DE_TOKEN, TIPOS_DE_VAGA } from '../dominio/regras';
import { FAIXAS } from '../dominio/aderencia';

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

// T2: cargos e questionário de fit cultural. Sem dado pessoal (nada aqui é de candidato).
export const Cargos = definirTabela({
  planilha: PLANILHA_TALENTOS,
  aba: 'Cargos',
  esquema: z.object({ nome: texto(), descricao: textoOpcional() }),
});

export const Caracteristicas = definirTabela({
  planilha: PLANILHA_TALENTOS,
  aba: 'Caracteristicas',
  esquema: z.object({ nome: texto() }),
});

export const CaracteristicasCargo = definirTabela({
  planilha: PLANILHA_TALENTOS,
  aba: 'CaracteristicasCargo',
  esquema: z.object({ cargo_id: texto(), caracteristica_id: texto(), nivel_esperado: inteiro() }),
});

export const PerguntasFit = definirTabela({
  planilha: PLANILHA_TALENTOS,
  aba: 'PerguntasFit',
  esquema: z.object({ caracteristica_id: texto(), texto: texto(), escala_max: inteiro() }),
});

// T3: modelos de etapas, vagas e candidaturas. As colunas de quem se candidatou são pessoais.
export const ModelosEtapas = definirTabela({
  planilha: PLANILHA_TALENTOS,
  aba: 'ModelosEtapas',
  esquema: z.object({ nome: texto() }),
});

export const EtapasDoModelo = definirTabela({
  planilha: PLANILHA_TALENTOS,
  aba: 'EtapasDoModelo',
  esquema: z.object({ modelo_id: texto(), posicao: inteiro(), nome: texto() }),
});

export const Vagas = definirTabela({
  planilha: PLANILHA_TALENTOS,
  aba: 'Vagas',
  esquema: z.object({
    titulo: texto(),
    cargo_id: textoOpcional(),
    /** Código da área ou do serviço no Núcleo (decide quem é o coordenador da vaga). */
    area: textoOpcional(),
    servico: textoOpcional(),
    tipo: z.enum(TIPOS_DE_VAGA),
    modelo_etapas_id: textoOpcional(),
    situacao: z.enum(SITUACOES_DA_VAGA),
    descricao: textoOpcional(),
    publicada_em: texto(),
    encerrada_em: textoOpcional(),
  }),
});

export const Candidaturas = definirTabela({
  planilha: PLANILHA_TALENTOS,
  aba: 'Candidaturas',
  esquema: z.object({
    candidato_id: texto(),
    vaga_id: texto(),
    etapa_ordem: inteiro(),
    etapa_nome: texto(),
    situacao: z.enum(SITUACOES_DA_CANDIDATURA),
  }),
  sigilo: { etapa_nome: 'pessoal', situacao: 'pessoal' },
});

export const HistoricoEtapaCandidatura = definirTabela({
  planilha: PLANILHA_TALENTOS,
  aba: 'HistoricoEtapaCandidatura',
  esquema: z.object({
    candidatura_id: texto(),
    etapa_ordem: inteiro(),
    etapa_nome: texto(),
    entrou_em: texto(),
    saiu_em: textoOpcional(),
    movido_por: texto(),
    motivo: textoOpcional(),
  }),
  sigilo: { motivo: 'pessoal' },
});

export const RespostasFit = definirTabela({
  planilha: PLANILHA_TALENTOS,
  aba: 'RespostasFit',
  esquema: z.object({ candidatura_id: texto(), pergunta_id: texto(), resposta: inteiro(), respondido_em: texto() }),
  sigilo: { resposta: 'pessoal' },
});

/** Só a faixa, nunca um número (decisão da Diretoria). Guardada na hora da resposta (regra 14). */
export const CandidaturasAderencia = definirTabela({
  planilha: PLANILHA_TALENTOS,
  aba: 'CandidaturasAderencia',
  esquema: z.object({ candidatura_id: texto(), caracteristica_id: texto(), faixa: z.enum(FAIXAS), calculada_em: texto() }),
  sigilo: { faixa: 'pessoal' },
});

export const TABELAS_TALENTOS = [
  Candidatos, TokensCandidato, Curriculos, Formacoes, Experiencias, ArquivosCurriculo,
  Cargos, Caracteristicas, CaracteristicasCargo, PerguntasFit,
  ModelosEtapas, EtapasDoModelo, Vagas, Candidaturas, HistoricoEtapaCandidatura, RespostasFit, CandidaturasAderencia,
] as const;

