/**
 * Banco no Neon (produção), pelo driver para funções sem estado (ADR-042).
 * A conexão da aplicação usa o papel `elo_app` (sem DELETE); a de migração é outra, só usada ao aplicar migrações.
 * O endereço de conexão nunca vai para mensagem, log, auditoria nem navegador.
 */
import { Pool } from '@neondatabase/serverless';
import type { Banco, Consultas, Valor } from './banco';
import { ErroBanco } from './banco';

function consultasDe(q: { query: (sql: string, p?: unknown[]) => Promise<{ rows: unknown[] }> }): Consultas {
  return {
    async consultar<T>(sql: string, parametros?: readonly Valor[]) {
      try {
        const r = await q.query(sql, parametros && parametros.length > 0 ? ([...parametros] as unknown[]) : undefined);
        return r.rows as T[];
      } catch (e) {
        // A mensagem do Postgres pode citar valores; só o código SQLSTATE vai adiante.
        const codigo = (e as { code?: string }).code;
        throw Object.assign(new ErroBanco(`O banco recusou o comando${codigo ? ` (${codigo})` : ''}.`), { codigo });
      }
    },
  };
}

async function emTransacao<R>(pool: Pool, fn: (tx: Consultas) => Promise<R>): Promise<R> {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const r = await fn(consultasDe(cliente));
    await cliente.query('COMMIT');
    return r;
  } catch (e) {
    await cliente.query('ROLLBACK').catch(() => undefined);
    throw e;
  } finally {
    cliente.release();
  }
}

export function criarBancoNeon(conexao: { aplicacao: string; migracao?: string }): Banco {
  const pool = new Pool({ connectionString: conexao.aplicacao });
  return {
    ...consultasDe(pool),
    transacao: (fn) => emTransacao(pool, fn),
    async administrar(fn) {
      if (!conexao.migracao) throw new ErroBanco('Este banco não tem a conexão de migração configurada.');
      const adm = new Pool({ connectionString: conexao.migracao });
      try {
        return await fn({ ...consultasDe(adm), transacao: (f) => emTransacao(adm, f) });
      } finally {
        await adm.end();
      }
    },
    fechar: () => pool.end(),
  };
}
