/**
 * Permissões dos cadastros do Núcleo (ADR-049): três níveis por cadastro.
 * "Excluir" nunca apaga: é encerrar e reativar (regra 6).
 */
export const CADASTROS_DO_NUCLEO = ['pessoas', 'servicos', 'acessos', 'areas', 'unidades'] as const;
export type CadastroDoNucleo = (typeof CADASTROS_DO_NUCLEO)[number];

export const NIVEIS = ['ler', 'escrever', 'excluir'] as const;
export type Nivel = (typeof NIVEIS)[number];

export const PERMISSAO_GERENCIAR_PERFIS = 'core.perfis.gerenciar';

export const permissaoDoNucleo = (cadastro: CadastroDoNucleo, nivel: Nivel) => `core.${cadastro}.${nivel}`;

export const TODAS_AS_PERMISSOES_DE_NIVEL: readonly string[] = CADASTROS_DO_NUCLEO.flatMap((c) => NIVEIS.map((n) => permissaoDoNucleo(c, n)));

const tres = (c: CadastroDoNucleo) => NIVEIS.map((n) => permissaoDoNucleo(c, n));

/** Permissão antiga → as novas que preservam exatamente o que ela liberava. `manter`: a antiga segue valendo. */
export const MIGRACAO_DE_PERMISSOES: readonly { antiga: string; novas: string[]; manter: boolean }[] = [
  { antiga: 'core.pessoas.ver', novas: ['core.pessoas.ler'], manter: false },
  { antiga: 'core.pessoas.editar', novas: ['core.pessoas.escrever', 'core.pessoas.excluir'], manter: false },
  { antiga: 'core.organizacao.gerenciar', novas: [...tres('servicos'), ...tres('areas'), ...tres('unidades')], manter: true },
  { antiga: 'core.acessos.gerenciar', novas: tres('acessos'), manter: false },
];

/** Níveis encadeados: excluir exige escrever, que exige ler. Devolve o conjunto completo e consistente. */
export function encadearNiveis(permissoes: Iterable<string>): Set<string> {
  const s = new Set(permissoes);
  for (const c of CADASTROS_DO_NUCLEO) {
    if (s.has(permissaoDoNucleo(c, 'excluir'))) s.add(permissaoDoNucleo(c, 'escrever'));
    if (s.has(permissaoDoNucleo(c, 'escrever'))) s.add(permissaoDoNucleo(c, 'ler'));
  }
  return s;
}

export function niveisConsistentes(permissoes: Iterable<string>): boolean {
  const s = new Set(permissoes);
  return CADASTROS_DO_NUCLEO.every((c) => {
    const [l, e, x] = NIVEIS.map((n) => s.has(permissaoDoNucleo(c, n)));
    return (!x || e) && (!e || l);
  });
}
