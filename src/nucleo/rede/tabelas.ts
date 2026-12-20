/**
 * Abas da planilha "rede", da Operadora do Elo (ADR-012): o cadastro das
 * instituições e quem administra a rede. Não guarda dados de pessoas
 * atendidas, folha nem orçamento de nenhuma instituição.
 */
import { z } from 'zod';
import { CICLOS, PLANOS } from './planos';
import { booleano, dataOpcional, definirTabela, numeroOpcional, texto, textoOpcional } from '@/nucleo/dados/tabela';

export const SITUACOES_INSTITUICAO = ['preparacao', 'ativa', 'suspensa'] as const;

export const Instituicoes = definirTabela({
  schema: 'rede',
  tabela: 'Instituicoes',
  esquema: z.object({
    codigo: texto(),
    nome: texto(),
    nome_completo: textoOpcional(),
    /** Vazio quando a instituição não tem domínio de e-mail próprio (só entra por cadastro, ADR-052). */
    dominio: textoOpcional(),
    /** Sem uso desde o endereço único (ADR-052); a coluna não é apagada. */
    enderecos: textoOpcional(),
    /** Todo e-mail do domínio pode tentar entrar (ADR-052). Desligada: só e-mails registrados em `acessos`. */
    entrada_por_dominio: booleano(),
    situacao: z.enum(SITUACOES_INSTITUICAO),
    /** IDs das planilhas no Drive da instituição, em JSON ({"nucleo":"…","auditoria":"…"}). */
    planilhas: texto(),
    /** ID da pasta da instituição no Drive compartilhado, onde o Elo cria as planilhas (ADR-018). */
    pasta: textoOpcional(),
    /** E-mails dos administradores iniciais, separados por vírgula. */
    administradores_iniciais: textoOpcional(),
    /** E-mail institucional de envio dos avisos ("não-responda@"), do domínio da instituição (ADR-027). */
    remetente_email: textoOpcional(),
    /** Unidades iniciais, "codigo=Nome" separadas por ponto e vírgula. */
    unidades: textoOpcional(),
    /** Projeto do banco da instituição no Neon (ADR-042); vazio enquanto o banco não foi criado. */
    banco_projeto: textoOpcional(),
    /** Endereço de conexão do banco da instituição, cifrado (nunca vai para tela, log nem auditoria). */
    banco_conexao: textoOpcional(),
  }),
  sigilo: { banco_conexao: 'sensivel' },
});

export const AdministradoresRede = definirTabela({
  schema: 'rede',
  tabela: 'Administradores',
  esquema: z.object({
    email: texto(),
    nome: texto(),
  }),
  sigilo: { email: 'pessoal', nome: 'pessoal' },
});

/** Registro central de acessos (ADR-052): em quais instituições um e-mail pode tentar entrar. Só índice de descoberta. */
export const Acessos = definirTabela({
  schema: 'rede',
  tabela: 'Acessos',
  esquema: z.object({
    email: texto(),
    instituicao: texto(),
    origem: z.enum(['cadastro', 'administrador_inicial']),
  }),
  sigilo: { email: 'pessoal' },
});

/** Assinatura de cada instituição (ADR-048). Sem linha = isenta. */
export const Assinaturas = definirTabela({
  schema: 'rede',
  tabela: 'Assinaturas',
  esquema: z.object({
    instituicao: texto(),
    plano: z.enum(PLANOS),
    ciclo: z.enum(CICLOS),
    /** Ids dos complementos contratados, separados por vírgula. */
    complementos: textoOpcional(),
    /** Vazio até o primeiro pagamento. */
    vencimento: dataOpcional(),
    contato_cobranca: texto(),
    suspensa_por_falta_de_pagamento: booleano(),
    aviso_vencimento_em: dataOpcional(),
    aviso_suspensao_em: dataOpcional(),
    observacao: textoOpcional(),
  }),
  sigilo: { contato_cobranca: 'pessoal' },
});

/** Pagamentos recebidos e estornos (só inclusão: corrigir é estornar). */
export const Pagamentos = definirTabela({
  schema: 'rede',
  tabela: 'Pagamentos',
  esquema: z.object({
    instituicao: texto(),
    tipo: z.enum(['pagamento', 'estorno']),
    recebido_em: texto(),
    ciclo: texto(),
    plano: texto(),
    /** Opcional e informativo (os preços ficam fora do Elo). */
    valor_centavos: numeroOpcional(),
    vencimento_anterior: dataOpcional(),
    novo_vencimento: dataOpcional(),
    registrado_por: texto(),
  }),
  sigilo: { registrado_por: 'pessoal' },
});

export type RegInstituicao = z.infer<typeof Instituicoes.esquema> & { id: string; versao: number; ativo: boolean };
