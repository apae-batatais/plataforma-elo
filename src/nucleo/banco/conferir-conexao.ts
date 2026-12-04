/**
 * "Conferir conexão com o banco" (ADR-042, entrega 3): testa a chave do Neon e o banco da instituição e devolve
 * "funcionando" ou o motivo do erro em português simples, com o que fazer. Só quem tem `core.banco.conferir`
 * (Administração da plataforma); a conferência fica na auditoria, sem valores. Nunca devolve a chave, o endereço
 * de conexão nem a mensagem crua do banco ou do Neon.
 */
import { ErroPermissao, type Autorizador } from '@/nucleo/acesso/autorizador';
import type { Planilhas } from '@/nucleo/armazenamento/tabela';
import { registrarAuditoria } from '@/nucleo/auditoria/auditoria';
import type { Migracao } from './migracoes';
import { ErroNeon } from './neon-api';
import { situacaoDoBanco, type FabricaDeBancos } from './provisionar';

export const PERMISSAO_CONFERIR_BANCO = 'core.banco.conferir';

export type MotivoDoErro = 'chave_nao_configurada' | 'chave' | 'banco_nao_encontrado' | 'regiao' | 'sem_resposta' | 'banco' | 'migracao_pendente';

export type ConferenciaDoBanco =
  | { resultado: 'funcionando'; regiao: string; hora: string }
  /** Instituição sem banco criado: só a chave foi testada. */
  | { resultado: 'chave_funcionando'; hora: string }
  | { resultado: 'erro'; motivo: MotivoDoErro; mensagem: string; oQueFazer: string; hora: string };

const ERROS: Record<MotivoDoErro, { mensagem: string; oQueFazer: string }> = {
  chave_nao_configurada: {
    mensagem: 'A chave do Neon não está cadastrada na hospedagem.',
    oQueFazer: 'Peça ao DevOps para cadastrar a chave (NEON_API_KEY) na Netlify e confira de novo.',
  },
  chave: {
    mensagem: 'O Neon não aceitou a chave: ela está inválida ou sem permissão.',
    oQueFazer: 'Peça ao DevOps para gerar uma chave nova no Neon (conta da Operadora), cadastrá-la na Netlify e conferir de novo.',
  },
  banco_nao_encontrado: {
    mensagem: 'O Neon não encontrou o banco desta instituição. Ele pode ter sido removido por lá.',
    oQueFazer: 'Peça à Administração da rede para usar "Tentar de novo" em "Criar banco" na instituição.',
  },
  regiao: {
    mensagem: 'O banco desta instituição está numa região diferente da combinada.',
    oQueFazer: 'Não use o banco ainda. Fale com o DevOps: a região combinada e a do banco precisam ser a mesma.',
  },
  sem_resposta: {
    mensagem: 'O Neon não respondeu.',
    oQueFazer: 'Espere alguns minutos e confira de novo. Se continuar, peça ao DevOps para ver se o Neon está fora do ar.',
  },
  banco: {
    mensagem: 'O Neon respondeu, mas o banco da instituição não aceitou a conexão.',
    oQueFazer: 'Confira de novo em alguns minutos. Se continuar, peça à Administração da rede para usar "Criar banco" outra vez na instituição.',
  },
  migracao_pendente: {
    mensagem: 'A conexão funciona, mas o banco está atrás da versão do Elo (falta atualizar).',
    oQueFazer: 'Peça à Administração da rede para usar "Atualizar banco" na instituição.',
  },
};

const erro = (motivo: MotivoDoErro, hora: string): ConferenciaDoBanco => ({ resultado: 'erro', motivo, hora, ...ERROS[motivo] });

export interface AlvoDaConferencia {
  codigo: string;
  /** Projeto no Neon; ausente enquanto o banco não foi criado. */
  bancoProjeto?: string;
  /** Conexão cifrada do banco. */
  bancoConexao?: string;
}

export interface OpcoesDaConferencia {
  /** Região combinada (`NEON_REGIAO`). */
  regiao: string;
  agora?: () => Date;
  migracoes?: readonly Migracao[];
  segredo?: string;
}

/**
 * `fabrica` é `null` quando a chave do Neon não está configurada. Não grava nada no banco nem no Neon; só a
 * auditoria da conferência (acao `estrutura`, entidade `banco`, resultado e motivo, nunca valores).
 */
export async function conferirConexaoDoBanco(
  p: Planilhas,
  quem: Autorizador,
  fabrica: FabricaDeBancos | null,
  alvo: AlvoDaConferencia,
  opcoes: OpcoesDaConferencia,
): Promise<ConferenciaDoBanco> {
  if (!quem.temPermissao(PERMISSAO_CONFERIR_BANCO)) throw new ErroPermissao();
  const hora = (opcoes.agora ?? (() => new Date()))().toISOString();
  const resultado = await conferir(fabrica, alvo, opcoes, hora);
  await registrarAuditoria(p, {
    usuario: quem.email,
    acao: 'estrutura',
    entidade: 'banco',
    detalhes: { conferencia: resultado.resultado === 'erro' ? `erro:${resultado.motivo}` : resultado.resultado },
  });
  return resultado;
}

async function conferir(fabrica: FabricaDeBancos | null, alvo: AlvoDaConferencia, opcoes: OpcoesDaConferencia, hora: string): Promise<ConferenciaDoBanco> {
  if (!fabrica) return erro('chave_nao_configurada', hora);
  try {
    await fabrica.projetos.conferirChave();
    if (!alvo.bancoConexao) return { resultado: 'chave_funcionando', hora };
    if (alvo.bancoProjeto) {
      const regiao = await fabrica.projetos.regiaoDoProjeto(alvo.bancoProjeto);
      if (regiao && regiao !== opcoes.regiao) return erro('regiao', hora);
    }
    const s = await situacaoDoBanco(fabrica, alvo.codigo, alvo.bancoConexao, { migracoes: opcoes.migracoes, segredo: opcoes.segredo });
    if (s.situacao === 'erro') return erro('banco', hora);
    if (s.situacao === 'migracao_pendente') return erro('migracao_pendente', hora);
    return { resultado: 'funcionando', regiao: opcoes.regiao, hora };
  } catch (e) {
    if (e instanceof ErroNeon) {
      if (e.motivo === 'chave') return erro('chave', hora);
      if (e.motivo === 'nao_encontrado') return erro('banco_nao_encontrado', hora);
      if (e.motivo === 'sem_resposta') return erro('sem_resposta', hora);
    }
    return erro('sem_resposta', hora);
  }
}

/** Código curto da conferência (vai no endereço da tela depois da conferência; não tem dado sensível). */
export function codigoDaConferencia(c: ConferenciaDoBanco): string {
  return c.resultado === 'erro' ? `erro-${c.motivo}` : c.resultado;
}

/** Refaz a conferência a partir do código e da hora. Devolve `null` se o código não é conhecido. */
export function conferenciaDoCodigo(codigo: string | undefined, hora: string | undefined, regiao: string): ConferenciaDoBanco | null {
  const h = hora && !Number.isNaN(Date.parse(hora)) ? new Date(hora).toISOString() : '';
  if (!codigo || !h) return null;
  if (codigo === 'funcionando') return { resultado: 'funcionando', regiao, hora: h };
  if (codigo === 'chave_funcionando') return { resultado: 'chave_funcionando', hora: h };
  const motivo = codigo.replace(/^erro-/, '') as MotivoDoErro;
  return codigo.startsWith('erro-') && motivo in ERROS ? erro(motivo, h) : null;
}
