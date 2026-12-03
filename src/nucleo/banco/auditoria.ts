/** Auditoria no banco (ADR-042, regra 3): `auditoria.eventos` só aceita inclusão e guarda colunas, nunca valores. */
import type { Consultas } from './banco';

export interface EventoAuditoriaBanco {
  usuario: string;
  acao: 'leitura' | 'inclusao' | 'alteracao' | 'encerramento' | 'exportacao' | 'entrada' | 'estrutura';
  entidade: string;
  registroId?: string | null;
  detalhes?: Record<string, unknown>;
}

export async function registrarEvento(c: Consultas, e: EventoAuditoriaBanco, agora = new Date()): Promise<void> {
  await c.consultar(
    'INSERT INTO auditoria.eventos (ocorrido_em, usuario, acao, entidade, registro_id, detalhes) VALUES ($1, $2, $3, $4, $5, $6)',
    [agora, e.usuario, e.acao, e.entidade, e.registroId ?? null, e.detalhes ? JSON.stringify(e.detalhes) : null],
  );
}
