/**
 * Apps por plano (ADR-048, #357, entrega 2): app fora do plano some do menu, da agenda, da busca e das ligações;
 * instituição isenta continua com tudo; o plano vem da assinatura da rede.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { Autorizador } from '@/nucleo/acesso/autorizador';
import { idsPrevisiveis } from '@/nucleo/armazenamento/ids-previsiveis';
import { lerTabelas, type Dados } from '@/nucleo/dados/tabela';
import { popularDadosFicticios } from '@/nucleo/estrutura/dados-ficticios';
import { prepararEstrutura } from '@/nucleo/estrutura/preparar';
import { Atribuicoes, PerfilPermissoes, Servicos, Usuarios } from '@/nucleo/estrutura/tabelas';
import { salvarAssinatura } from '@/nucleo/rede/assinatura';
import { APPS_DO_PLANO } from '@/nucleo/rede/planos';
import { autorizadorDaRede, instituicoesCadastradas, salvarInstituicao } from '@/nucleo/rede/rede';
import { lerAgenda } from '@/plataforma/agenda';
import { APPS_COM_PLANO, desligadosDe, desligadosPorPlano, lembrarDesligados } from '@/plataforma/apps-liberados';
import { buscarTudo } from '@/plataforma/busca';
import { lerLigacao, numerosDePessoas } from '@/plataforma/ligacoes';
import { navegacaoDoUsuario } from '@/plataforma/navegacao';
import { ESTRUTURA_DOS_MODULOS, popularDemonstracaoDosModulos } from '@/plataforma/registro-modulos';
import { armazenamentoDeTeste } from '../apoio/dados-teste';
import { redeDeTeste } from '../apoio/rede-teste';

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

const comTudo = (): Autorizador => {
  const set = new Set(['orcamento.acessar', 'requisicoes.acessar', 'parcerias.acessar', 'projetos.acessar', 'saude.acessar', 'avaliacao.acessar', 'comunicacao.acessar', 'conhecimento.acessar', 'educacao.acessar', 'core.organizacao.gerenciar', 'talentos.cargos.gerenciar']);
  return { permissoes: () => set, temPermissao: (x: string) => set.has(x), temPermissaoAlgumEscopo: (x: string) => set.has(x) } as unknown as Autorizador;
};
const menu = (desligados?: ReadonlySet<string>) =>
  (navegacaoDoUsuario(comTudo(), false, { desligados, comRede: true }).find((g) => g.titulo === 'Apps')?.itens ?? []).flatMap((i) => (i.apps ? i.apps.map((a) => a.rotulo) : [i.rotulo]));

describe('quais apps o plano libera', () => {
  it('isenta (sem plano) não desliga nada', () => {
    expect(desligadosPorPlano(undefined).size).toBe(0);
  });

  it('Básico desliga Orçamento, Projetos, Parcerias, Talentos e os complementos; Avançado com Saúde só desliga Avaliação e Educação', () => {
    const basico = desligadosPorPlano(APPS_DO_PLANO.basico);
    for (const a of ['orcamento', 'projetos', 'parcerias', 'talentos', 'avaliacao', 'educacao', 'saude']) expect(basico.has(a)).toBe(true);
    for (const a of ['requisicoes', 'comunicacao', 'conhecimento']) expect(basico.has(a)).toBe(false);
    const avancado = desligadosPorPlano([...APPS_DO_PLANO.avancado, 'saude']);
    expect([...avancado].sort()).toEqual(['avaliacao', 'educacao']);
    expect(APPS_COM_PLANO).toContain('talentos');
  });
});

describe('menu', () => {
  it('sem plano mostra todos; no Básico some Orçamento e os setoriais', () => {
    expect(menu()).toContain('Orçamento');
    const nomes = menu(desligadosPorPlano(APPS_DO_PLANO.basico));
    expect(nomes).toEqual(expect.arrayContaining(['Requisições', 'Comunicação']));
    for (const fora of ['Orçamento', 'Parcerias', 'Projetos', 'Saúde', 'Educação']) expect(nomes).not.toContain(fora);
  });

  it('o app Talentos sai do menu fora do plano e o Núcleo continua', () => {
    const itens = (d?: ReadonlySet<string>) => navegacaoDoUsuario(comTudo(), false, { desligados: d, comRede: true }).flatMap((g) => g.itens.map((i) => i.rotulo));
    expect(itens()).toContain('Talentos');
    const sem = itens(desligadosPorPlano(APPS_DO_PLANO.basico));
    expect(sem).not.toContain('Talentos');
    expect(sem).toEqual(expect.arrayContaining(['Início', 'Agenda', 'Plano']));
  });
});

describe('agenda, busca e ligações', () => {
  it('a agenda e a busca não trazem itens de app fora do plano', async () => {
    const quem = await como('diretoria@exemplo.local');
    lembrarDesligados(p, new Set());
    const antes = await lerAgenda(p, quem, { agora: AGORA });
    lembrarDesligados(p, desligadosPorPlano(APPS_DO_PLANO.basico));
    const depois = await lerAgenda(p, quem, { agora: AGORA });
    expect(depois.itens.every((i) => !['parcerias', 'projetos', 'avaliacao'].includes(i.app))).toBe(true);
    expect(antes.itens.some((i) => ['parcerias', 'projetos', 'avaliacao'].includes(i.app))).toBe(true);
    const b = await buscarTudo(p, quem, 'termo', { agora: AGORA });
    expect(b.grupos.every((g) => !['parcerias', 'projetos'].includes(g.app))).toBe(true);
    lembrarDesligados(p, new Set());
  });

  it('ligação com app fora do plano fica indisponível, sem ler dados', async () => {
    lembrarDesligados(p, desligadosPorPlano(APPS_DO_PLANO.basico));
    let leu = false;
    const r = await lerLigacao('orcamento', async () => ((leu = true), { estado: 'ok' as const, dados: 1 }), { desligados: desligadosDe(p) });
    expect(r.estado).toBe('indisponivel');
    expect(leu).toBe(false);
    expect(await numerosDePessoas(p).indicadoresDoServico({ codigo: 'x' } as never)).toBeNull();
    lembrarDesligados(p, new Set());
    expect(desligadosDe(p)).toBeUndefined();
  });
});

describe('plano vindo da assinatura da rede', () => {
  it('instituicoesCadastradas leva os apps liberados; sem assinatura fica isenta (sem lista)', async () => {
    const rede = await redeDeTeste();
    const quem = await autorizadorDaRede(rede, 'rede@operadora.org', ['rede@operadora.org']);
    const base = { nome: 'Instituição', dominio: 'exemplo.org.br', enderecos: [], pasta: 'pasta1111111111111111111', administradoresIniciais: ['ti@exemplo.org.br'], unidades: [{ codigo: 'sede', nome: 'Sede' }] };
    await salvarInstituicao(rede, quem, { ...base, codigo: 'com-plano' });
    await salvarInstituicao(rede, quem, { ...base, codigo: 'isenta', dominio: 'isenta.org.br', pasta: 'pasta2222222222222222222', administradoresIniciais: ['ti@isenta.org.br'] });
    await salvarAssinatura(rede, quem, 'com-plano', { plano: 'basico', ciclo: 'mensal', complementos: ['saude'], contatoCobranca: 'c@exemplo.org.br' });
    const lista = await instituicoesCadastradas(rede);
    const com = lista.find((i) => i.codigo === 'com-plano');
    expect(com?.appsLiberados).toEqual([...APPS_DO_PLANO.basico, 'saude']);
    expect(lista.find((i) => i.codigo === 'isenta')?.appsLiberados).toBeUndefined();
  });
});
