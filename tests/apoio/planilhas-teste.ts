import { readFileSync } from 'node:fs';
import { ARQUIVO_MODELO_BANCO } from './modelo-banco';
import type { Planilhas } from '@/nucleo/armazenamento/tabela';
import { prepararEstrutura } from '@/nucleo/estrutura/preparar';
import { popularDadosFicticios, UNIDADES_FICTICIAS } from '@/nucleo/estrutura/dados-ficticios';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { TABELAS_NO_BANCO } from '@/plataforma/registro-modulos';
import type { Banco } from '@/nucleo/banco/banco';
import { criarBancoPglite, exportarBancoPglite } from '@/nucleo/banco/pglite';

let modelo: Promise<Blob> | undefined;

async function lerModelo(): Promise<Blob> {
  try {
    return new Blob([readFileSync(ARQUIVO_MODELO_BANCO)]);
  } catch {
    // Sem a preparação da suíte (um arquivo rodado sozinho em outro executor): migra aqui, uma vez.
    const base = await criarBancoPglite();
    const copia = await exportarBancoPglite(base);
    await base.fechar();
    return copia;
  }
}

/** Banco novo, já migrado: abre uma cópia do modelo preparado antes da suíte (bem mais rápido que migrar de novo). */
export async function novoBancoMigrado(): Promise<Banco> {
  modelo ??= lerModelo();
  return criarBancoPglite({ copiaDe: await modelo });
}

/**
 * Dados de teste no Postgres (PGlite) com as migrações reais, a estrutura do Núcleo e, opcionalmente,
 * os dados fictícios. É o mesmo armazenamento da produção (ADR-042, ADR-045).
 * `extras` e `noBanco` são aceitos só para não quebrar quem já os passa; não têm mais efeito.
 */
export async function planilhasDeTeste(opcoes: { comDadosFicticios?: boolean; extras?: string[]; noBanco?: boolean } = {}): Promise<Planilhas> {
  const armazenamento = new ArmazenamentoNucleoBanco(await novoBancoMigrado(), TABELAS_NO_BANCO);
  const p: Planilhas = { armazenamento, idDe: (c) => c };
  await prepararEstrutura(p, {}, 'sistema', UNIDADES_FICTICIAS);
  if (opcoes.comDadosFicticios) await popularDadosFicticios(p);
  return p;
}

/** Só o armazenamento (banco migrado, sem preparar a estrutura), para testes que montam o resto sozinhos. */
export async function armazenamentoDeTeste(): Promise<ArmazenamentoNucleoBanco> {
  return new ArmazenamentoNucleoBanco(await novoBancoMigrado(), TABELAS_NO_BANCO);
}
