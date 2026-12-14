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

let aberto: Promise<Banco> | undefined;

/** Esvazia todas as tabelas de dados (menos o controle de migrações) e zera os contadores. */
async function limpar(banco: Banco): Promise<void> {
  await banco.administrar(async (adm) => {
    const tabelas = await adm.consultar<{ t: string }>(
      `SELECT format('%I.%I', schemaname, tablename) AS t FROM pg_tables
       WHERE schemaname NOT IN ('pg_catalog', 'information_schema') AND NOT (schemaname = 'nucleo' AND tablename = 'migracoes_aplicadas')`,
    );
    await adm.consultar(`TRUNCATE ${tabelas.map((x) => x.t).join(', ')} RESTART IDENTITY CASCADE`);
  });
}

/**
 * Banco já migrado e vazio. Um PGlite por arquivo de teste: o primeiro teste abre uma cópia do modelo e os
 * seguintes reaproveitam o mesmo banco, esvaziado (bem mais rápido que abrir outro). Cada chamada invalida o
 * banco da chamada anterior: um teste que precisa de dois bancos ao mesmo tempo usa `bancoSeparadoDeTeste`.
 */
export async function novoBancoMigrado(): Promise<Banco> {
  if (!aberto) {
    modelo ??= lerModelo();
    aberto = criarBancoPglite({ copiaDe: await modelo });
    return aberto;
  }
  const banco = await aberto;
  await limpar(banco);
  return banco;
}

/** Banco novo e independente (para o teste que precisa de dois ao mesmo tempo). */
export async function bancoSeparadoDeTeste(): Promise<Banco> {
  modelo ??= lerModelo();
  return criarBancoPglite({ copiaDe: await modelo });
}

/**
 * Dados de teste no Postgres (PGlite) com as migrações reais, a estrutura do Núcleo e, opcionalmente,
 * os dados fictícios. É o mesmo armazenamento da produção (ADR-042, ADR-045).
 * `separado`: banco independente, para o teste que usa dois ao mesmo tempo (o padrão reaproveita o do arquivo).
 * `extras` e `noBanco` são aceitos só para não quebrar quem já os passa; não têm mais efeito.
 */
export async function planilhasDeTeste(opcoes: { comDadosFicticios?: boolean; extras?: string[]; noBanco?: boolean; separado?: boolean } = {}): Promise<Planilhas> {
  const armazenamento = new ArmazenamentoNucleoBanco(opcoes.separado ? await bancoSeparadoDeTeste() : await novoBancoMigrado(), TABELAS_NO_BANCO);
  const p: Planilhas = { armazenamento, idDe: (c) => c };
  await prepararEstrutura(p, {}, 'sistema', UNIDADES_FICTICIAS);
  if (opcoes.comDadosFicticios) await popularDadosFicticios(p);
  return p;
}

/** Só o armazenamento (banco migrado, sem preparar a estrutura), para testes que montam o resto sozinhos. */
export async function armazenamentoDeTeste(): Promise<ArmazenamentoNucleoBanco> {
  return new ArmazenamentoNucleoBanco(await novoBancoMigrado(), TABELAS_NO_BANCO);
}
