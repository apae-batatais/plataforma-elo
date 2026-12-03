/**
 * Migrações (ADR-042, regra 6): arquivos SQL numerados (`migracoes/0001_nome.sql`), aplicados uma vez,
 * em ordem, cada um dentro de uma transação. Migração aplicada nunca é editada; mudança nova é arquivo novo.
 * O banco guarda o que já foi aplicado em `nucleo.migracoes_aplicadas`.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Banco, Consultas } from './banco';
import { ErroBanco } from './banco';

export interface Migracao {
  numero: number;
  nome: string;
  sql: string;
}

const PADRAO = /^(\d{4})_([a-z0-9_]+)\.sql$/;

/** Lê os arquivos de uma pasta de migrações, em ordem. Números repetidos ou com buraco são erro. */
export function lerMigracoes(pasta: string): Migracao[] {
  const lista = readdirSync(pasta)
    .filter((f) => f.endsWith('.sql'))
    .map((f) => {
      const m = PADRAO.exec(f);
      if (!m) throw new ErroBanco(`Arquivo de migração com nome fora do padrão (0001_nome.sql): ${f}`);
      return { numero: Number(m[1]), nome: m[2], sql: readFileSync(path.join(pasta, f), 'utf8') };
    })
    .sort((a, b) => a.numero - b.numero);
  lista.forEach((m, i) => {
    if (m.numero !== i + 1) throw new ErroBanco(`As migrações precisam ser numeradas em sequência, sem repetir: esperado ${i + 1}, achei ${m.numero}.`);
  });
  return lista;
}

/** Migrações do Núcleo (nesta pasta). Cada módulo traz as suas em `src/modulos/<id>/banco/` nas entregas seguintes. */
export function migracoesDoNucleo(): Migracao[] {
  return lerMigracoes(path.join(process.cwd(), 'src/nucleo/banco/migracoes'));
}

/** Migrações do banco da rede (cadastro das instituições, da Operadora). */
export function migracoesDaRede(): Migracao[] {
  return lerMigracoes(path.join(process.cwd(), 'src/nucleo/banco/migracoes-rede'));
}

async function jaAplicadas(c: Consultas): Promise<Set<number>> {
  const existe = await c.consultar<{ ok: boolean }>(`SELECT to_regclass('nucleo.migracoes_aplicadas') IS NOT NULL AS ok`);
  if (!existe[0]?.ok) return new Set();
  const linhas = await c.consultar<{ numero: number }>('SELECT numero FROM nucleo.migracoes_aplicadas');
  return new Set(linhas.map((l) => Number(l.numero)));
}

/** Aplica as migrações pendentes, em ordem. Devolve os números aplicados agora. */
export async function aplicarMigracoes(banco: Banco, migracoes: readonly Migracao[] = migracoesDoNucleo()): Promise<number[]> {
  return banco.administrar(async (adm) => {
    const feitas = await jaAplicadas(adm);
    const novas: number[] = [];
    for (const m of migracoes) {
      if (feitas.has(m.numero)) continue;
      await adm.transacao(async (tx) => {
        await tx.consultar(m.sql);
        await tx.consultar('INSERT INTO nucleo.migracoes_aplicadas (numero, nome) VALUES ($1, $2)', [m.numero, m.nome]);
      });
      novas.push(m.numero);
    }
    return novas;
  });
}

/** Situação do banco frente ao código (regra 7): quantas migrações faltam. */
export async function migracoesPendentes(banco: Consultas, migracoes: readonly Migracao[] = migracoesDoNucleo()): Promise<number[]> {
  const feitas = await jaAplicadas(banco);
  return migracoes.filter((m) => !feitas.has(m.numero)).map((m) => m.numero);
}
