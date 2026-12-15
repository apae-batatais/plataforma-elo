/**
 * Banco em PGlite: Postgres dentro do processo, sem conta nem rede (ADR-042, decisão 9).
 * Usado na demonstração, nas prévias de Pull Request e nos testes, com as mesmas migrações do Neon.
 * Depois das migrações, a conexão assume o papel `elo_app` (sem DELETE), como em produção.
 */
import { PGlite } from '@electric-sql/pglite';
import type { Banco, Consultas, Valor } from './banco';
import { ErroBanco } from './banco';
import { aplicarMigracoes, type Migracao } from './migracoes';

type Executor = Pick<PGlite, 'query' | 'exec'>;

function consultasDe(db: Executor): Consultas {
  return {
    async consultar<T>(sql: string, parametros?: readonly Valor[]) {
      if (!parametros || parametros.length === 0) {
        // Sem parâmetros aceita vários comandos (migrações); devolve as linhas do último.
        const r = await db.exec(sql);
        return (r[r.length - 1]?.rows ?? []) as T[];
      }
      const r = await db.query<T>(sql, parametros as unknown[]);
      return r.rows;
    },
  };
}

/** Bancos PGlite abertos, para o apoio de teste copiar um já migrado (ver `copiarBancoPglite`). */
const instancias = new WeakMap<Banco, PGlite>();

/** Guarda o conteúdo de um banco PGlite já migrado, para abrir cópias dele sem refazer as migrações (só testes). */
export async function exportarBancoPglite(banco: Banco): Promise<Blob> {
  const db = instancias.get(banco);
  if (!db) throw new ErroBanco('Só bancos criados por criarBancoPglite podem ser exportados.');
  return (await db.dumpDataDir('none')) as Blob;
}

export async function criarBancoPglite(opcoes: { migracoes?: readonly Migracao[]; semMigracoes?: boolean; copiaDe?: Blob } = {}): Promise<Banco> {
  const db = new PGlite(opcoes.copiaDe ? { loadDataDir: opcoes.copiaDe } : undefined);
  await db.waitReady;
  // PGlite tem uma conexão só: as operações são enfileiradas para não misturar transações.
  let fila: Promise<unknown> = Promise.resolve();
  const emFila = <R>(fn: () => Promise<R>): Promise<R> => {
    const r = fila.then(fn, fn);
    fila = r.catch(() => undefined);
    return r;
  };

  const comoAplicacao = consultasDe(db);
  const banco: Banco = {
    consultar: (sql, p) => emFila(() => comoAplicacao.consultar(sql, p)),
    transacao: (fn) =>
      emFila(() =>
        db.transaction(async (t) => {
          return fn(consultasDe(t));
        }),
      ),
    administrar: (fn) =>
      emFila(async () => {
        await db.exec('RESET ROLE');
        try {
          return await fn({
            ...consultasDe(db),
            transacao: (f) => db.transaction(async (t) => f(consultasDe(t))),
          });
        } finally {
          await db.exec('SET ROLE elo_app').catch(() => undefined);
        }
      }),
    fechar: () => db.close(),
  };

  instancias.set(banco, db);
  if (opcoes.copiaDe) {
    // A cópia já tem as migrações; só reassume o papel da aplicação (sem DELETE), como depois de migrar.
    await db.exec('SET ROLE elo_app');
    return banco;
  }
  if (!opcoes.semMigracoes) {
    try {
      await aplicarMigracoes(banco, opcoes.migracoes);
    } catch (e) {
      await db.close();
      throw new ErroBanco(`Não foi possível preparar o banco de demonstração: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return banco;
}
