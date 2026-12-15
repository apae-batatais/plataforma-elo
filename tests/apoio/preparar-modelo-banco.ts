/**
 * Roda uma vez antes de toda a suíte: migra um PGlite e guarda o conteúdo num arquivo temporário.
 * Cada teste abre uma cópia dele em vez de refazer as migrações (ADR-045, regra 2).
 */
import { renameSync, writeFileSync } from 'node:fs';
import { criarBancoPglite, exportarBancoPglite } from '@/nucleo/banco/pglite';
import { ARQUIVO_MODELO_BANCO } from './modelo-banco';

export default async function preparar(): Promise<void> {
  const base = await criarBancoPglite();
  const copia = await exportarBancoPglite(base);
  await base.fechar();
  const provisorio = `${ARQUIVO_MODELO_BANCO}.${process.pid}`;
  writeFileSync(provisorio, Buffer.from(await copia.arrayBuffer()));
  renameSync(provisorio, ARQUIVO_MODELO_BANCO);
}
