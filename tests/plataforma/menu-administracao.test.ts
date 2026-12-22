import { describe, expect, it } from 'vitest';
import type { Autorizador } from '@/nucleo/acesso/autorizador';
import { chaveDoGrupo, grupoAberto } from '@/ui/grupos-do-menu';
import { LIMITE_PARA_AGRUPAR, navegacaoDoUsuario } from '@/plataforma/navegacao';

function com(...permissoes: string[]): Autorizador {
  const set = new Set(permissoes);
  return {
    permissoes: () => set,
    temPermissao: (p: string) => set.has(p),
    temPermissaoAlgumEscopo: (p: string) => set.has(p),
  } as unknown as Autorizador;
}
const admin = (aut: Autorizador) => navegacaoDoUsuario(aut, false).find((g) => g.titulo === 'Administração');

const TUDO = [
  'core.acessos.ler', 'core.perfis.gerenciar', 'core.areas.ler', 'core.servicos.ler', 'core.feriados.gerenciar',
  'core.dpo.gerenciar', 'core.banco.conferir', 'core.organizacao.gerenciar',
];

describe('menu Administração por assunto', () => {
  it('com 6 itens ou mais, agrupa pelas três seções, na ordem', () => {
    const g = admin(com(...TUDO))!;
    expect(g.agrupar).toBe(true);
    const secoes = [...new Set(g.itens.map((i) => i.secao))];
    expect(secoes).toEqual(['Pessoas e acesso', 'Estrutura', 'Sistema']);
    const de = (s: string) => g.itens.filter((i) => i.secao === s).map((i) => i.rotulo);
    expect(de('Pessoas e acesso')).toEqual(['Acessos', 'Perfis de acesso', 'Encarregado de dados']);
    expect(de('Estrutura')).toEqual(['Áreas', 'Serviços', 'Feriados']);
    expect(de('Sistema')).toEqual(['Conexão com o banco', 'Atualização do Elo']);
  });

  it('Administração não traz mais telas do Talentos, mesmo para quem tem as permissões (ADR-054)', () => {
    const g = admin(com(...TUDO, 'talentos.cargos.gerenciar', 'talentos.modelos_etapas.gerenciar', 'talentos.vagas.gerenciar', 'talentos.divulgacao.gerenciar'))!;
    expect(g.itens.map((i) => i.secao)).not.toContain('Gestão de pessoas');
    for (const r of ['Cargos', 'Modelos de etapas', 'Vagas e candidatos', 'Divulgação do Talentos']) expect(g.itens.map((i) => i.rotulo)).not.toContain(r);
  });

  it('com 5 itens ou menos, a lista fica simples', () => {
    const g = admin(com('core.acessos.ler', 'core.feriados.gerenciar'))!;
    expect(g.agrupar).toBe(false);
    expect(g.itens.map((i) => i.rotulo)).toEqual(['Acessos', 'Feriados']);
    expect(LIMITE_PARA_AGRUPAR).toBe(5);
  });

  it('cada item só aparece para quem tem a permissão', () => {
    const g = admin(com('core.areas.ler', 'core.servicos.ler'))!;
    expect(g.itens.map((i) => i.rotulo)).toEqual(['Áreas', 'Serviços']);
    expect(admin(com())).toBeUndefined();
  });

  it('o alerta de atualização continua no item', () => {
    const g = navegacaoDoUsuario(com(...TUDO), false, { estruturaDesatualizada: true }).find((x) => x.titulo === 'Administração')!;
    expect(g.itens.find((i) => i.rotulo === 'Atualização do Elo')?.alerta).toBe('Atualizar');
  });

  it('abre o grupo da tela atual e lembra a escolha nos demais, com a chave da Administração', () => {
    expect(grupoAberto('Estrutura', 'Estrutura', {})).toBe(true);
    expect(grupoAberto('Sistema', 'Estrutura', {})).toBe(false);
    expect(grupoAberto('Sistema', 'Estrutura', { Sistema: true })).toBe(true);
    expect(chaveDoGrupo('administracao', 'Sistema')).toBe('elo-menu-grupo:administracao:Sistema');
  });
});
