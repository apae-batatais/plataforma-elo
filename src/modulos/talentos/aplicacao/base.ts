/** Apoio comum dos casos de uso do candidato (ADR-041): a identidade vem sempre da sessão, nunca do cliente. */
import { registrarAuditoria } from '@/nucleo/auditoria/auditoria';
import type { Planilhas } from '@/nucleo/armazenamento/tabela';
import { ErroAcessoCandidato } from '../dominio/regras';

/** Quem é o candidato, já conferido pela plataforma (cookie próprio, tipo `candidato`, mesma instituição). */
export interface SessaoCandidato {
  tipo: 'candidato';
  candidatoId: string;
}

/** Primeira linha de todo caso de uso do candidato: recusa sessão de colaborador (ou ausente). */
export function exigirCandidato(sessao: { tipo?: string; candidatoId?: string } | null | undefined): SessaoCandidato {
  if (!sessao || sessao.tipo !== 'candidato' || !sessao.candidatoId) throw new ErroAcessoCandidato();
  return { tipo: 'candidato', candidatoId: sessao.candidatoId };
}

export const quemFez = (candidatoId: string) => `candidato:${candidatoId}`;
export const autoriaDe = (candidatoId: string, agora: Date) => ({ email: quemFez(candidatoId), agora: () => agora });

export const auditar = (
  p: Planilhas,
  candidatoId: string,
  acao: 'inclusao' | 'alteracao' | 'encerramento' | 'entrada',
  entidade: string,
  registroId: string,
  colunas: string[],
  agora: Date,
) => registrarAuditoria(p, { usuario: quemFez(candidatoId), acao, entidade, registroId, detalhes: { colunas } }, agora);

export const mais = (d: Date, horas: number) => new Date(d.getTime() + horas * 3600_000);
