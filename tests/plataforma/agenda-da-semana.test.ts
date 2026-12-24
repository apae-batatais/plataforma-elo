import { beforeAll, describe, expect, it } from 'vitest';
import { Autorizador } from '@/nucleo/acesso/autorizador';
import { armazenamentoDeTeste } from '../apoio/dados-teste';
import { idsPrevisiveis } from '@/nucleo/armazenamento/ids-previsiveis';
import { lerTabelas, type Dados } from '@/nucleo/dados/tabela';
import { popularDadosFicticios } from '@/nucleo/estrutura/dados-ficticios';
import { prepararEstrutura } from '@/nucleo/estrutura/preparar';
import { Atribuicoes, PerfilPermissoes, Servicos, Usuarios } from '@/nucleo/estrutura/tabelas';
import type { ItemDaAgenda } from '@/nucleo/modulos/agenda-busca';
import { PedidosComunicacao } from '@/modulos/comunicacao/dados/tabelas';
import { lerAgendaDaSemana, MAX_ITENS_DA_SEMANA, montarAgendaDaSemana } from '@/plataforma/agenda-da-semana';
import { ESTRUTURA_DOS_MODULOS, popularDemonstracaoDosModulos } from '@/plataforma/registro-modulos';

const AGORA = new Date('2026-11-14T15:00:00Z');
let p: Dados;

async function como(email: string): Promise<Autorizador> {
  const [usuarios, atribuicoes, perfilPermissoes, servicos] = await lerTabelas(p, [Usuarios, Atribuicoes, PerfilPermissoes, Servicos] as const);
  return new Autorizador(email, { usuarios: usuarios.ativos(), atribuicoes: atribuicoes.ativos(), perfilPermissoes: perfilPermissoes.ativos(), servicos: servicos.todos() });
}

beforeAll(async () => {
  p = { armazenamento: await armazenamentoDeTeste(), novoId: idsPrevisiveis('teste') };
  await prepararEstrutura(p, ESTRUTURA_DOS_MODULOS, 'sistema', []);
  await popularDadosFicticios(p);
  await popularDemonstracaoDosModulos(p);
});

const item = (o: Partial<ItemDaAgenda>): ItemDaAgenda => ({
  app: 'projetos', tipo: 'Atividade', titulo: 'Item', data: '2026-11-16', ate: null, mes: null, servico: null, href: '/x', vencivel: true, ...o,
});

describe('Agenda da semana: junção (regras 13 e 16)', () => {
  const hoje = '2026-11-14';
  it('mantém hoje e os 6 dias seguintes; atrasadas vão ao topo marcadas; o resto fica fora', () => {
    const a = montarAgendaDaSemana(
      [
        item({ titulo: 'Dia 7', data: '2026-11-20' }),
        item({ titulo: 'Dia 8', data: '2026-11-21' }),
        item({ titulo: 'Hoje', data: '2026-11-14' }),
        item({ titulo: 'Atrasada', data: '2026-11-02' }),
        item({ titulo: 'Sem dia', data: null, mes: '2026-11' }),
        item({ titulo: 'Passou sem vencer', data: '2026-11-01', vencivel: false }),
      ],
      hoje,
    );
    expect(a.ate).toBe('2026-11-20');
    expect(a.itens.map((i) => [i.titulo, i.atrasada])).toEqual([
      ['Atrasada', true],
      ['Hoje', false],
      ['Dia 7', false],
    ]);
  });

  it('ordena por data e título e corta em 8, dizendo quantos ficaram de fora', () => {
    const muitos = Array.from({ length: 10 }, (_, i) => item({ titulo: `T${String(i).padStart(2, '0')}`, data: '2026-11-15' }));
    const a = montarAgendaDaSemana(muitos, hoje);
    expect(a.itens).toHaveLength(MAX_ITENS_DA_SEMANA);
    expect(a.itens[0].titulo).toBe('T00');
    expect(a.semMostrar).toBe(2);
  });
});

describe('Agenda da semana: só o que é da pessoa (decisão 2 da Diretoria)', () => {
  it('atividade em que a pessoa é responsável entra (atrasada no topo); a de outro responsável não', async () => {
    const a = await lerAgendaDaSemana(p, await como('funcionario@exemplo.local'), { agora: AGORA });
    expect(a.falhas).toEqual([]);
    const titulos = a.itens.map((i) => i.titulo);
    expect(titulos.some((t) => t.startsWith('Atividade: Preparar os canteiros'))).toBe(true);
    expect(titulos.some((t) => t.includes('Oficinas de cultivo'))).toBe(false);
    expect(a.itens[0].atrasada).toBe(true);
    for (const i of a.itens) expect(i.href).toMatch(/^\/(projetos|comunicacao)\//);
  });

  it('a Diretoria não recebe atividade que não é dela', async () => {
    const a = await lerAgendaDaSemana(p, await como('diretoria@exemplo.local'), { agora: AGORA });
    expect(a.itens.some((i) => i.tipo === 'Atividade')).toBe(false);
  });

  it('publicação agendada só aparece para quem fez o pedido, nem para a Comunicação nem para quem vê tudo', async () => {
    const [pedidos] = await lerTabelas(p, [PedidosComunicacao] as const);
    const agendado = pedidos.ativos().find((x) => x.situacao === 'agendado' && x.agendado_para)!;
    const doDono = await lerAgendaDaSemana(p, await como(agendado.solicitante), { agora: new Date(Date.parse(agendado.agendado_para!) - 86_400_000) });
    expect(doDono.itens.some((i) => i.href === `/comunicacao/${agendado.id}`)).toBe(true);
    for (const email of ['diretoria@exemplo.local', 'comunicacao@exemplo.local']) {
      if (email === agendado.solicitante) continue;
      const outro = await lerAgendaDaSemana(p, await como(email), { agora: new Date(Date.parse(agendado.agendado_para!) - 86_400_000) });
      expect(outro.itens.some((i) => i.href === `/comunicacao/${agendado.id}`), email).toBe(false);
    }
  });

  it('app desligado some da agenda da semana', async () => {
    const a = await lerAgendaDaSemana(p, await como('funcionario@exemplo.local'), { agora: AGORA, desligados: new Set(['projetos']) });
    expect(a.itens.some((i) => i.app === 'projetos')).toBe(false);
  });
});
