/**
 * Gravação de registros no banco (ADR-042, regras 1 e 2), no mesmo espírito de `inserir`/`atualizar` das planilhas:
 * colunas de controle (`id`, `versao`, `ativo`, `criado_*`, `atualizado_*`), nada é apagado e a gravação
 * só vale se a versão lida ainda for a atual (`UPDATE … WHERE id = ? AND versao = ?`).
 *
 * Nomes de tabela e coluna vêm sempre do código (declarados pelos módulos), nunca de entrada de pessoa;
 * mesmo assim são conferidos e entre aspas. Os valores vão sempre por parâmetro.
 */
import type { Consultas, Valor } from './banco';
import { ErroConflito, ErroNaoEncontrado } from '@/nucleo/armazenamento/tabela';

const IDENTIFICADOR = /^[a-z][a-z0-9_]*$/;

function nome(n: string): string {
  if (!IDENTIFICADOR.test(n)) throw new Error(`Nome inválido para o banco: ${n}`);
  return `"${n}"`;
}

function tabelaCompleta(t: string): string {
  const [schema, tabela, resto] = t.split('.');
  if (!schema || !tabela || resto) throw new Error(`Informe a tabela como schema.tabela: ${t}`);
  return `${nome(schema)}.${nome(tabela)}`;
}

const CONTROLE = new Set(['id', 'versao', 'ativo', 'criado_em', 'criado_por', 'atualizado_em', 'atualizado_por']);

export interface AutoriaBanco {
  email: string;
  agora?: () => Date;
}

export type Linha = Record<string, unknown> & { id: string; versao: number; ativo: boolean };

export async function inserirRegistro(
  c: Consultas,
  tabela: string,
  campos: Record<string, Valor>,
  autoria: AutoriaBanco,
  id: string = crypto.randomUUID(),
): Promise<Linha> {
  const agora = autoria.agora?.() ?? new Date();
  for (const k of Object.keys(campos)) if (CONTROLE.has(k)) throw new Error(`A coluna de controle "${k}" não é informada ao incluir.`);
  const dados: Record<string, Valor> = {
    id,
    versao: 1,
    ativo: true,
    criado_em: agora,
    criado_por: autoria.email,
    atualizado_em: agora,
    atualizado_por: autoria.email,
    ...campos,
  };
  const colunas = Object.keys(dados);
  const r = await c.consultar<Linha>(
    `INSERT INTO ${tabelaCompleta(tabela)} (${colunas.map(nome).join(', ')}) VALUES (${colunas.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
    colunas.map((k) => dados[k]),
  );
  return r[0];
}

/**
 * Altera campos de um registro, só se a versão lida ainda for a atual. Se outra pessoa gravou antes,
 * lança `ErroConflito` e nada é alterado. Devolve o registro novo e os NOMES das colunas alteradas.
 */
export async function atualizarRegistro(
  c: Consultas,
  tabela: string,
  id: string,
  versaoLida: number,
  mudancas: Record<string, Valor> & { ativo?: boolean },
  autoria: AutoriaBanco,
): Promise<{ registro: Linha; colunasAlteradas: string[] }> {
  for (const k of Object.keys(mudancas)) if (CONTROLE.has(k) && k !== 'ativo') throw new Error(`A coluna de controle "${k}" não pode ser alterada.`);
  const agora = autoria.agora?.() ?? new Date();
  const colunas = Object.keys(mudancas);
  const sets = colunas.map((k, i) => `${nome(k)} = $${i + 1}`);
  const n = colunas.length;
  const antes = await c.consultar<Linha>(`SELECT * FROM ${tabelaCompleta(tabela)} WHERE id = $1`, [id]);
  if (antes.length === 0) throw new ErroNaoEncontrado(`Registro ${id} não encontrado em "${tabela}".`);
  const r = await c.consultar<Linha>(
    `UPDATE ${tabelaCompleta(tabela)} SET ${[...sets, `"versao" = "versao" + 1`, `"atualizado_em" = $${n + 1}`, `"atualizado_por" = $${n + 2}`].join(', ')} WHERE "id" = $${n + 3} AND "versao" = $${n + 4} RETURNING *`,
    [...colunas.map((k) => mudancas[k]), agora, autoria.email, id, versaoLida],
  );
  if (r.length === 0) throw new ErroConflito(id);
  const colunasAlteradas = colunas.filter((k) => JSON.stringify(antes[0][k]) !== JSON.stringify(r[0][k]));
  return { registro: r[0], colunasAlteradas };
}
