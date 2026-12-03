/**
 * Banco de cada instituição (ADR-042, regra 8): cria o projeto no Neon, aplica as migrações, cria o papel da
 * aplicação (`elo_app`, sem DELETE) e devolve o endereço de conexão **cifrado**. Também atualiza o banco
 * (migrações pendentes) e confere a situação. O endereço de conexão nunca aparece em mensagem de erro.
 *
 * Falha no meio não deixa nada pela metade: o identificador do projeto é guardado assim que existe e criar de
 * novo reaproveita o projeto; as migrações aplicadas ficam registradas e nenhuma roda duas vezes.
 */
import { randomBytes } from 'node:crypto';
import type { Banco } from './banco';
import { ErroBanco } from './banco';
import { cifrarConexao, decifrarConexao, type Conexao } from './conexao';
import { aplicarMigracoes, migracoesDoNucleo, migracoesPendentes, type Migracao } from './migracoes';
import type { ProjetosDeBanco } from './neon-api';

export interface FabricaDeBancos {
  projetos: ProjetosDeBanco;
  /** Abre o banco de um endereço de conexão. Quem chama fecha com `fechar()`. */
  abrir(conexao: Conexao): Banco;
}

export interface BancoDaInstituicao {
  codigo: string;
  /** Projeto já criado (de uma tentativa anterior). */
  projetoId?: string;
  /** Conexão já guardada, cifrada. */
  conexaoCifrada?: string;
}

export interface BancoCriado {
  projetoId: string;
  conexaoCifrada: string;
  migracoesAplicadas: number[];
}

export type SituacaoDoBanco = { situacao: 'sem_banco' } | { situacao: 'em_dia' } | { situacao: 'migracao_pendente'; pendentes: number[] } | { situacao: 'erro' };

export function nomeDoProjeto(codigo: string): string {
  return `elo-${codigo}`;
}

function conexaoDaAplicacao(uriDono: string, senha: string): string {
  const u = new URL(uriDono);
  u.username = 'elo_app';
  u.password = senha;
  return u.toString();
}

async function comBanco<R>(fabrica: FabricaDeBancos, conexao: Conexao, fn: (b: Banco) => Promise<R>): Promise<R> {
  const banco = fabrica.abrir(conexao);
  try {
    return await fn(banco);
  } finally {
    await banco.fechar().catch(() => undefined);
  }
}

/**
 * Cria (ou completa) o banco da instituição. `aoCriarProjeto` guarda o identificador do projeto no cadastro
 * assim que ele existe, para uma nova tentativa não duplicar.
 */
export async function criarBancoDaInstituicao(
  fabrica: FabricaDeBancos,
  atual: BancoDaInstituicao,
  aoCriarProjeto: (projetoId: string) => Promise<void>,
  opcoes: { migracoes?: readonly Migracao[]; segredo?: string } = {},
): Promise<BancoCriado> {
  const migracoes = opcoes.migracoes ?? migracoesDoNucleo();
  let projetoId = atual.projetoId;
  if (!projetoId) {
    projetoId = (await fabrica.projetos.criarProjeto(nomeDoProjeto(atual.codigo))).projetoId;
    await aoCriarProjeto(projetoId);
  }
  const uriDono = await fabrica.projetos.conexaoDoDono(projetoId);
  const dono: Conexao = { aplicacao: uriDono, migracao: uriDono };

  // Já tem conexão guardada e ela funciona: só completa o que faltar (idempotente), sem trocar a senha.
  let conexaoCifrada = atual.conexaoCifrada;
  const feitas = await comBanco(fabrica, dono, async (banco) => {
    const novas = await aplicarMigracoes(banco, migracoes);
    if (!conexaoCifrada) {
      const senha = randomBytes(24).toString('hex');
      await banco.administrar(async (adm) => {
        await adm.consultar(`ALTER ROLE elo_app WITH LOGIN PASSWORD '${senha}'`);
      });
      conexaoCifrada = cifrarConexao(atual.codigo, { aplicacao: conexaoDaAplicacao(uriDono, senha), migracao: uriDono }, opcoes.segredo);
    }
    return novas;
  });

  // Confere como a aplicação vai conectar: o papel sem DELETE enxerga todas as migrações.
  const final = decifrarConexao(atual.codigo, conexaoCifrada!, opcoes.segredo);
  const pendentes = await comBanco(fabrica, final, (b) => migracoesPendentes(b, migracoes));
  if (pendentes.length) throw new ErroBanco('O banco foi criado, mas a conferência final não passou. Tente de novo; nada foi duplicado.');
  return { projetoId, conexaoCifrada: conexaoCifrada!, migracoesAplicadas: feitas };
}

/** Aplica as migrações pendentes no banco já criado. Devolve os números aplicados agora. */
export async function atualizarBancoDaInstituicao(
  fabrica: FabricaDeBancos,
  codigo: string,
  conexaoCifrada: string,
  opcoes: { migracoes?: readonly Migracao[]; segredo?: string } = {},
): Promise<number[]> {
  const conexao = decifrarConexao(codigo, conexaoCifrada, opcoes.segredo);
  return comBanco(fabrica, conexao, (b) => aplicarMigracoes(b, opcoes.migracoes ?? migracoesDoNucleo()));
}

/** Situação do banco frente ao código (regra 7). Nunca devolve o endereço nem a mensagem do banco. */
export async function situacaoDoBanco(
  fabrica: FabricaDeBancos,
  codigo: string,
  conexaoCifrada: string | undefined,
  opcoes: { migracoes?: readonly Migracao[]; segredo?: string } = {},
): Promise<SituacaoDoBanco> {
  if (!conexaoCifrada) return { situacao: 'sem_banco' };
  try {
    const conexao = decifrarConexao(codigo, conexaoCifrada, opcoes.segredo);
    const pendentes = await comBanco(fabrica, conexao, (b) => migracoesPendentes(b, opcoes.migracoes ?? migracoesDoNucleo()));
    return pendentes.length ? { situacao: 'migracao_pendente', pendentes } : { situacao: 'em_dia' };
  } catch {
    return { situacao: 'erro' };
  }
}
