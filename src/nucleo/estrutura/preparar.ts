/**
 * "Aplicar atualização": grava a configuração inicial (perfis, permissões, unidades,
 * áreas) nas tabelas vazias. As tabelas em si vêm das migrações (ADR-042). Pode rodar
 * quantas vezes for preciso: nunca apaga nem altera o que já existe.
 */
import type { z } from 'zod';
import { atualizarVarios, inserirVarios, lerTabelas, type DefinicaoTabela, type Entrada, type Dados, type TabelaLida } from '@/nucleo/dados/tabela';
import { copiarFeriados } from '@/nucleo/feriados/feriados';
import { AREAS_INICIAIS, PERFIS_INICIAIS, PERMISSOES_INICIAIS, UNIDADES_PADRAO } from './dados-iniciais';
import { MIGRACAO_DE_PERMISSOES } from '@/nucleo/acesso/permissoes';
import { Areas, PerfilPermissoes, Perfis, TABELAS_DO_NUCLEO, Unidades } from './tabelas';

/**
 * Migração das permissões antigas dos cadastros do Núcleo para os três níveis (ADR-049).
 * Repetível: só age em perfil que tem a antiga ativa e ainda não tem linha (ativa ou encerrada) da nova,
 * então nunca devolve o que a tela retirou nem duplica.
 */
export function planejarMigracaoDePermissoes(todas: readonly { perfil: string; permissao: string; ativo: boolean; id: string; versao: number }[]) {
  const existe = new Set(todas.map((x) => `${x.perfil}|${x.permissao}`));
  const aInserir: { perfil: string; permissao: string }[] = [];
  const aEncerrar: { id: string; versao: number; perfil: string; permissao: string }[] = [];
  for (const m of MIGRACAO_DE_PERMISSOES) {
    for (const x of todas.filter((y) => y.ativo && y.permissao === m.antiga)) {
      for (const nova of m.novas) {
        const k = `${x.perfil}|${nova}`;
        if (!existe.has(k)) { existe.add(k); aInserir.push({ perfil: x.perfil, permissao: nova }); }
      }
      if (!m.manter) aEncerrar.push(x);
    }
  }
  return { aInserir, aEncerrar };
}

export interface ResultadoPreparacao {
  /** Sempre vazio: as tabelas vêm das migrações (ADR-042), não de "Aplicar atualização". */
  abasCriadas: string[];
  registrosIniciais: number;
  /** Ajustes de configuração aplicados em planilhas já preparadas antes. */
  ajustes: string[];
}


/** O que os módulos ativos acrescentam à estrutura. */
export interface EstruturaDosModulos {
  tabelas?: readonly DefinicaoTabela<z.ZodObject>[];
  perfis?: readonly { codigo: string; nome: string; descricao: string }[];
  permissoes?: readonly { perfil: string; permissao: string }[];
  /** Permissões que uma versão anterior deu e que deixaram de valer: "Aplicar atualização" desativa. */
  permissoesRetiradas?: readonly { perfil: string; permissao: string }[];
  /** Feriados que um módulo guardava por conta própria; "Aplicar atualização" copia para o Núcleo (sem repetir data). */
  feriadosAntigos?: { planilha: string; ler: (p: Dados) => Promise<readonly { data: string; nome: string }[]> };
}

export async function prepararEstrutura(
  p: Dados,
  modulos: EstruturaDosModulos = {},
  autor = 'sistema',
  /** Unidades da instituição (do cadastro dela); gravadas só se a aba estiver vazia. */
  unidadesIniciais: readonly { codigo: string; nome: string }[] = UNIDADES_PADRAO,
): Promise<ResultadoPreparacao> {
  const porPlanilha = new Set<string>([...TABELAS_DO_NUCLEO, ...(modulos.tabelas ?? [])].map((def) => def.schema));

  const [unidades, areas, perfis, permissoes] = await lerTabelas(p, [Unidades, Areas, Perfis, PerfilPermissoes] as const);
  const semear = async <E extends z.ZodObject>(tabela: TabelaLida<E>, linhas: Entrada<E>[]) =>
    tabela.todos().length > 0 ? 0 : inserirVarios(p, tabela, linhas, { email: autor });
  // Perfis e permissões: inclui os que nunca existiram (inclusive os trazidos
  // pelos módulos). Um que a administração desativou não volta.
  const faltando = <T,>(existentes: T[], desejados: readonly T[], chave: (x: T) => string) => {
    const ja = new Set(existentes.map(chave));
    return desejados.filter((x) => !ja.has(chave(x)) && (ja.add(chave(x)), true));
  };
  const novosPerfis = faltando(perfis.todos() as { codigo: string; nome: string; descricao: string | null }[], [...PERFIS_INICIAIS, ...(modulos.perfis ?? [])], (x) => x.codigo);
  const novasPermissoes = faltando(permissoes.todos() as { perfil: string; permissao: string }[], [...PERMISSOES_INICIAIS, ...(modulos.permissoes ?? [])], (x) => `${x.perfil}|${x.permissao}`);
  const registrosIniciais =
    (await semear(unidades, [...unidadesIniciais])) +
    (await semear(areas, AREAS_INICIAIS)) +
    (await inserirVarios(p, perfis, novosPerfis as Entrada<typeof Perfis.esquema>[], { email: autor })) +
    (await inserirVarios(p, permissoes, novasPermissoes as Entrada<typeof PerfilPermissoes.esquema>[], { email: autor }));

  // Ajustes de versões antigas (renomear unidades de uma instituição, desativar o CER) já
  // foram aplicados em 30/10/2026 e saíram daqui: o Elo não guarda regra de uma instituição só.
  const ajustes: string[] = [];
  const retirar = new Set((modulos.permissoesRetiradas ?? []).map((x) => `${x.perfil}|${x.permissao}`));
  const aRetirar = (permissoes.ativos() as { id: string; versao: number; perfil: string; permissao: string }[]).filter((x) => retirar.has(`${x.perfil}|${x.permissao}`));
  if (aRetirar.length) {
    await atualizarVarios(p, PerfilPermissoes, aRetirar.map((x) => ({ id: x.id, versao: x.versao, mudancas: { ativo: false } })), { email: autor });
    ajustes.push(...aRetirar.map((x) => `permissão retirada: ${x.perfil} › ${x.permissao}`));
  }

  const migracao = planejarMigracaoDePermissoes(
    (await lerTabelas(p, [PerfilPermissoes] as const))[0].todos() as { perfil: string; permissao: string; ativo: boolean; id: string; versao: number }[],
  );
  if (migracao.aInserir.length) {
    await inserirVarios(p, permissoes, migracao.aInserir as Entrada<typeof PerfilPermissoes.esquema>[], { email: autor });
    ajustes.push(`${migracao.aInserir.length} permissões novas dos cadastros do Núcleo (ler, escrever, excluir)`);
  }
  if (migracao.aEncerrar.length) {
    await atualizarVarios(p, PerfilPermissoes, migracao.aEncerrar.map((x) => ({ id: x.id, versao: x.versao, mudancas: { ativo: false } })), { email: autor });
  }

  // Só quando a planilha do módulo está entre as preparadas (módulo ativo e planilha informada).
  if (modulos.feriadosAntigos && porPlanilha.has(modulos.feriadosAntigos.planilha)) {
    const copiados = await copiarFeriados(p, await modulos.feriadosAntigos.ler(p), autor);
    if (copiados) ajustes.push(`${copiados} feriados copiados para o Núcleo`);
  }

  return { abasCriadas: [], registrosIniciais, ajustes };
}

export interface ConferenciaEstrutura {
  /** Perfis que os módulos usam e ainda não estão na aba Perfis. */
  perfisFaltando: string[];
  /** Permissões ligadas a perfis que ainda não estão na aba PerfilPermissoes. */
  permissoesFaltando: number;
  /** Há algo que só "Aplicar atualização" resolve. */
  desatualizada: boolean;
}

/**
 * Confere, sem gravar nada, se a configuração de perfis e permissões está em dia
 * com a versão publicada (uma leitura da planilha do Núcleo). Depois de uma
 * atualização que traz permissões novas, elas só valem após "Aplicar atualização":
 * até lá, itens de menu somem para os perfis afetados.
 */
export async function conferirEstrutura(p: Dados, modulos: EstruturaDosModulos = {}): Promise<ConferenciaEstrutura> {
  const [perfis, permissoes] = await lerTabelas(p, [Perfis, PerfilPermissoes] as const);
  const temPerfil = new Set(perfis.todos().map((x) => x.codigo));
  const temPermissao = new Set(permissoes.todos().map((x) => `${x.perfil}|${x.permissao}`));
  const perfisFaltando = [...PERFIS_INICIAIS, ...(modulos.perfis ?? [])].filter((x) => !temPerfil.has(x.codigo)).map((x) => x.nome);
  const permissoesFaltando = new Set(
    [...PERMISSOES_INICIAIS, ...(modulos.permissoes ?? [])].map((x) => `${x.perfil}|${x.permissao}`).filter((k) => !temPermissao.has(k)),
  ).size;
  const retirar = new Set((modulos.permissoesRetiradas ?? []).map((x) => `${x.perfil}|${x.permissao}`));
  const aRetirar = permissoes.ativos().filter((x) => retirar.has(`${x.perfil}|${x.permissao}`)).length;
  const migracao = planejarMigracaoDePermissoes(permissoes.todos() as { perfil: string; permissao: string; ativo: boolean; id: string; versao: number }[]);
  const aMigrar = migracao.aInserir.length + migracao.aEncerrar.length;
  return { perfisFaltando, permissoesFaltando, desatualizada: perfisFaltando.length > 0 || permissoesFaltando > 0 || aRetirar > 0 || aMigrar > 0 };
}
