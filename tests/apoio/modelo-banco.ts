import os from 'node:os';
import path from 'node:path';

/** Onde a preparação da suíte guarda o banco já migrado (um arquivo por pasta do projeto). */
export const ARQUIVO_MODELO_BANCO = path.join(os.tmpdir(), `elo-modelo-banco-${Buffer.from(process.cwd()).toString('hex').slice(-24)}.tar`);
