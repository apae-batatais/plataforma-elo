/**
 * Catálogo de planos da Rede (ADR-048, proposta #357): que apps cada plano inclui e quais são complementos.
 * O preço não entra aqui nem no Elo (a cobrança é feita por fora, sem gateway).
 */
export const PLANOS = ['basico', 'intermediario', 'avancado'] as const;
export type Plano = (typeof PLANOS)[number];
export const CICLOS = ['mensal', 'anual'] as const;
export type Ciclo = (typeof CICLOS)[number];

/** Apps setoriais (só quem atende e avalia pessoas): complemento à parte, em qualquer plano. */
export const COMPLEMENTOS = ['avaliacao', 'educacao', 'saude'] as const;
export type Complemento = (typeof COMPLEMENTOS)[number];

export const NOME_DO_PLANO: Record<Plano, string> = { basico: 'Básico', intermediario: 'Intermediário', avancado: 'Avançado' };
export const NOME_DO_CICLO: Record<Ciclo, string> = { mensal: 'Mensal', anual: 'Anual' };
export const NOME_DO_APP: Record<string, string> = {
  requisicoes: 'Requisições',
  comunicacao: 'Comunicação',
  conhecimento: 'Conhecimento',
  orcamento: 'Orçamento',
  projetos: 'Projetos',
  parcerias: 'Parcerias',
  talentos: 'Talentos',
  avaliacao: 'Avaliação',
  educacao: 'Educação',
  saude: 'Saúde',
};

const BASICO = ['requisicoes', 'comunicacao', 'conhecimento'] as const;
const INTERMEDIARIO = [...BASICO, 'orcamento'] as const;
const AVANCADO = [...INTERMEDIARIO, 'projetos', 'parcerias', 'talentos'] as const;

/** Apps incluídos em cada plano (o Núcleo é sempre incluso e não entra na lista). */
export const APPS_DO_PLANO: Record<Plano, readonly string[]> = { basico: BASICO, intermediario: INTERMEDIARIO, avancado: AVANCADO };

/** Apps liberados = os do plano mais os complementos contratados. */
export function appsLiberados(plano: Plano, complementos: readonly Complemento[]): string[] {
  return [...APPS_DO_PLANO[plano], ...COMPLEMENTOS.filter((c) => complementos.includes(c))];
}

/** Apps que somem do menu ao trocar de plano ou tirar complemento. */
export function appsQueSaem(de: { plano: Plano; complementos: readonly Complemento[] }, para: { plano: Plano; complementos: readonly Complemento[] }): string[] {
  const depois = new Set(appsLiberados(para.plano, para.complementos));
  return appsLiberados(de.plano, de.complementos).filter((a) => !depois.has(a));
}
