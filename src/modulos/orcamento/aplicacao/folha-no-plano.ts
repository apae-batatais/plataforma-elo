/**
 * Onde a folha prevista aparece nos painéis de execução (#403). A escolha é do Financeiro (`orcamento.previsao.editar`),
 * por exercício: Grupo de Contas e Item (opcional). Nada é apagado: cada escolha é uma linha nova de `FolhaNoPlano` e vale
 * a mais recente do ano; "voltar à linha automática" grava uma linha sem Grupo. Só muda ONDE o valor aparece, nunca o valor,
 * por isso vale em qualquer situação do exercício. Sem dado pessoal; a auditoria guarda só as colunas.
 */
import { ErroPermissao, type Autorizador } from '@/nucleo/acesso/autorizador';
import { registrarAuditoria } from '@/nucleo/auditoria/auditoria';
import { inserir, lerTabelas, type Dados } from '@/nucleo/dados/tabela';
import { FolhaNoPlano, GruposGasto, ItensContabeis, type RegFolhaNoPlano } from '../dados/tabelas';
import { ErroValidacaoFolha as ErroPrevisao, previstoDaFolha, resumoFolhaParaPainel } from './folha';

const PERM = 'orcamento.previsao.editar';

/** Identificador da linha "Folha de pagamento (automática)", fora dos Grupos de Contas cadastrados. */
export const GRUPO_FOLHA_AUTOMATICA = '__folha__';
export const NOME_FOLHA_AUTOMATICA = 'Folha de pagamento (automática)';

export interface EscolhaDaFolha {
  /** Ano em que a escolha foi feita (menor que o pedido = herdada). */
  anoDaEscolha: number | null;
  grupoId: string | null;
  itemId: string | null;
  /** Id da linha lida, para conferir conflito ao salvar. */
  linhaId: string | null;
}

/** Linha ativa mais recente de cada ano. */
function vigentesPorAno(linhas: RegFolhaNoPlano[]): Map<number, RegFolhaNoPlano> {
  const m = new Map<number, RegFolhaNoPlano>();
  for (const x of [...linhas].sort((a, b) => a.criado_em.localeCompare(b.criado_em))) m.set(x.ano, x);
  return m;
}

/** Escolha do ano; sem escolha, vale a do ano anterior mais recente que tenha (decisão 3). */
export function escolhaDoAno(linhas: RegFolhaNoPlano[], ano: number, itemDoGrupo: (itemId: string, grupoId: string) => boolean): EscolhaDaFolha {
  const por = vigentesPorAno(linhas);
  const anos = [...por.keys()].filter((a) => a <= ano).sort((a, b) => b - a);
  const escolhido = anos.length ? por.get(anos[0])! : null;
  if (!escolhido) return { anoDaEscolha: null, grupoId: null, itemId: null, linhaId: null };
  const grupoId = escolhido.grupo_id || null;
  // Item que já não pertence ao Grupo: vale só o Grupo.
  const itemId = grupoId && escolhido.item_id && itemDoGrupo(escolhido.item_id, grupoId) ? escolhido.item_id : null;
  return { anoDaEscolha: escolhido.ano, grupoId, itemId, linhaId: escolhido.ano === ano ? escolhido.id : null };
}

export interface FolhaNoPlanoLida {
  ano: number;
  escolha: EscolhaDaFolha;
  /** A escolha vale deste ano anterior até alguém escolher para o ano. */
  herdadaDe: number | null;
  grupos: { id: string; nome: string }[];
  itens: { id: string; grupo_id: string; nome: string }[];
  /** Previsto anual da folha (o mesmo da Previsão); null se a folha cadastrada é de outro ano. */
  previstoAnual: number | null;
  anoDaFolha: number;
}

export async function lerFolhaNoPlano(p: Dados, quem: Autorizador, ano: number): Promise<FolhaNoPlanoLida> {
  if (!quem.temPermissao(PERM)) throw new ErroPermissao();
  const [linhasT, gruposT, itensT] = await lerTabelas(p, [FolhaNoPlano, GruposGasto, ItensContabeis] as const);
  const itens = itensT.ativos();
  const escolha = escolhaDoAno(linhasT.ativos(), ano, (i, g) => itens.some((x) => x.id === i && x.grupo_id === g));
  const r = await resumoFolhaParaPainel(p, { todas: true, ve: () => true });
  return {
    ano,
    escolha,
    herdadaDe: escolha.anoDaEscolha !== null && escolha.anoDaEscolha !== ano ? escolha.anoDaEscolha : null,
    grupos: gruposT.ativos().map((g) => ({ id: g.id, nome: g.nome })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    itens: itens.map((i) => ({ id: i.id, grupo_id: i.grupo_id, nome: i.nome })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    previstoAnual: r.ano === ano ? previstoDaFolha(r).reduce((s, l) => s + Math.round(l.anual * 100), 0) / 100 : null,
    anoDaFolha: r.ano,
  };
}

export const CONFLITO = 'Alguém alterou isto agora; recarregue.';

/**
 * Grava a escolha do ano. `grupoId` vazio = volta à linha automática. `linhaLida` é o id da linha vigente do ano que a
 * tela mostrou (null se o ano não tinha escolha própria): se mudou desde então, recusa.
 */
export async function salvarFolhaNoPlano(
  p: Dados, quem: Autorizador, dados: { ano: number; grupoId?: string | null; itemId?: string | null; linhaLida?: string | null },
): Promise<void> {
  if (!quem.temPermissao(PERM)) throw new ErroPermissao();
  const { ano } = dados;
  if (!Number.isInteger(ano) || ano < 2020 || ano > 2100) throw new ErroPrevisao('Ano inválido.');
  const grupoId = dados.grupoId?.trim() || null;
  const itemId = dados.itemId?.trim() || null;
  const [linhasT, gruposT, itensT] = await lerTabelas(p, [FolhaNoPlano, GruposGasto, ItensContabeis] as const);
  if (!grupoId && itemId) throw new ErroPrevisao('Escolha o Grupo de Contas do Item.');
  if (grupoId && !gruposT.ativos().some((g) => g.id === grupoId)) throw new ErroPrevisao('Grupo de Contas não encontrado.');
  if (itemId) {
    const item = itensT.ativos().find((i) => i.id === itemId);
    if (!item) throw new ErroPrevisao('Item contábil não encontrado.');
    if (item.grupo_id !== grupoId) throw new ErroPrevisao('O Item escolhido não é deste Grupo de Contas.');
  }
  const atual = vigentesPorAno(linhasT.ativos()).get(ano);
  if ((atual?.id ?? null) !== (dados.linhaLida ?? null)) throw new ErroPrevisao(CONFLITO);
  const r = await inserir(p, FolhaNoPlano, { ano, grupo_id: grupoId, item_id: itemId }, { email: quem.email });
  await registrarAuditoria(p, { usuario: quem.email, acao: 'inclusao', entidade: 'FolhaNoPlano', registroId: r.id, detalhes: { colunas: ['ano', 'grupo_id', 'item_id'] } });
}
