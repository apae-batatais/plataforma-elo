/**
 * Folha: quem vê, quem altera, e as regras aplicadas pelos casos de uso.
 * Só dados fictícios.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { Autorizador, ErroPermissao } from '@/nucleo/acesso/autorizador';
import { armazenamentoOrcamentoNoBanco } from './apoio-banco';
import { inserir, lerTabela, lerTabelas, type Dados } from '@/nucleo/dados/tabela';
import { popularDadosFicticios } from '@/nucleo/estrutura/dados-ficticios';
import { prepararEstrutura, type EstruturaDosModulos } from '@/nucleo/estrutura/preparar';
import { Atribuicoes, PerfilPermissoes, Perfis, RegistrosAuditoria, Servicos, Usuarios } from '@/nucleo/estrutura/tabelas';
import {
  encerrarPosto, ErroValidacaoFolha, fichaDoPosto, gradeDeRateio, listarPostos, resumoFolha, salvarParametros, salvarPosto, salvarRateios,
} from '../aplicacao/folha';
import { popularFolhaFicticia } from '../dados/ficticios';
import { Componentes, Postos, TABELAS_ORCAMENTO } from '../dados/tabelas';
import { componentesZerados, parametrosCom } from '../dominio/folha';
import { manifesto } from '../manifesto';

const ESTRUTURA: EstruturaDosModulos = {
  tabelas: [...TABELAS_ORCAMENTO] as never,
  perfis: manifesto.perfis,
  permissoes: Object.entries(manifesto.permissoesPorPerfil).flatMap(([perfil, l]) => l.map((permissao) => ({ perfil, permissao }))),
};

let p: Dados;

async function como(email: string) {
  const [usuarios, atribuicoes, perfilPermissoes, servicos] = await lerTabelas(p, [Usuarios, Atribuicoes, PerfilPermissoes, Servicos] as const);
  return new Autorizador(email, { usuarios: usuarios.ativos(), atribuicoes: atribuicoes.ativos(), perfilPermissoes: perfilPermissoes.ativos(), servicos: servicos.todos() });
}

const financeiro = () => como('financeiro@exemplo.local');
const dp = () => como('dp@exemplo.local');

function novoPosto(extra: Partial<Parameters<typeof salvarPosto>[2]> = {}): Parameters<typeof salvarPosto>[2] {
  return {
    ficha: '9001',
    colaborador: 'Pessoa Fictícia de Teste',
    cargo: 'PROFESSOR(A)',
    departamento: 'Educação',
    cargaHoraria: 150,
    inicio: '2020-02-01',
    observacao: null,
    componentes: { ...componentesZerados(5), salario_atual: 3000 },
    rateio: [{ centro: 'escola', percentual: 100 }],
    vigencia: '2027-01-01',
    ...extra,
  };
}

beforeEach(async () => {
  p = { armazenamento: await armazenamentoOrcamentoNoBanco() };
  await prepararEstrutura(p, ESTRUTURA);
  await popularDadosFicticios(p);
  await popularFolhaFicticia(p);
});

describe('resumo por serviço (totais)', () => {
  it('Financeiro vê todas as áreas, com alertas; o total bate com a soma dos centros', async () => {
    const r = await resumoFolha(p, await financeiro());
    expect(r.todasAsAreas).toBe(true);
    expect(new Set(r.centros.map((c) => c.area)).size).toBeGreaterThan(4);
    expect(r.alertas?.semRateio).toBe(2);
    expect(r.alertas?.vagasPrevistas).toBe(2);
    expect(Math.abs(r.total.anual - r.centros.reduce((s, c) => s + c.anual, 0))).toBeLessThan(1); // arredondamento por serviço
    expect(r.estudoAno.totalGeral).toBeCloseTo(r.total.anual, 0);
  });

  it('coordenação com escopo de área vê só os centros da própria área, sem alertas', async () => {
    const r = await resumoFolha(p, await como('coord.educacao@exemplo.local'));
    expect(r.todasAsAreas).toBe(false);
    expect(r.centros.length).toBeGreaterThan(0);
    expect(r.centros.every((c) => c.area === 'educacao')).toBe(true);
    expect(r.alertas).toBeNull();
  });

  it('coordenação de um serviço vê só o próprio serviço, proporcional à lotação', async () => {
    const r = await resumoFolha(p, await como('coord.ur@exemplo.local'));
    expect(r.centros.map((c) => c.codigo)).toEqual(['ur']);
    expect(r.estudoMes.totalGeral).toBeCloseTo(r.centros[0].mensal[r.mes - 1], 1);
  });

  it('Leitura vê totais; quem não tem permissão é recusado', async () => {
    expect((await resumoFolha(p, await como('leitura@exemplo.local'))).centros.length).toBeGreaterThan(0);
    await expect(resumoFolha(p, await como('tecnico.cer@exemplo.local'))).rejects.toBeInstanceOf(ErroPermissao);
  });
});

describe('valores individuais (regra 11)', () => {
  it('só Diretoria, Financeiro e Departamento Pessoal veem postos; Leitura e coordenação não', async () => {
    expect((await listarPostos(p, await como('diretoria@exemplo.local'))).postos.length).toBeGreaterThan(20);
    expect((await listarPostos(p, await dp())).postos.length).toBeGreaterThan(20);
    await expect(listarPostos(p, await como('leitura@exemplo.local'))).rejects.toBeInstanceOf(ErroPermissao);
    await expect(listarPostos(p, await como('coord.educacao@exemplo.local'))).rejects.toBeInstanceOf(ErroPermissao);
  });

  it('abrir a lista e a ficha registra auditoria de leitura, sem nomes nem valores', async () => {
    const lista = await listarPostos(p, await dp());
    const posto = lista.postos.find((x) => x.colaborador)!;
    const ficha = await fichaDoPosto(p, await dp(), posto.id);
    const auditoria = (await lerTabela(p, RegistrosAuditoria)).todos();
    expect(auditoria.filter((a) => a.acao === 'leitura' && a.entidade === 'Postos').map((a) => a.registro_id)).toEqual([null, posto.id]);
    const texto = JSON.stringify(auditoria);
    expect(texto).not.toContain(posto.colaborador!);
    expect(texto).not.toContain(String(ficha.componentes.salario_atual));
  });
});

describe('cadastro do posto e do rateio', () => {
  it('Departamento Pessoal cadastra; o posto entra no resumo do centro', async () => {
    const antes = (await resumoFolha(p, await financeiro())).centros.find((c) => c.codigo === 'escola')!.anual;
    await salvarPosto(p, await dp(), novoPosto());
    const depois = (await resumoFolha(p, await financeiro())).centros.find((c) => c.codigo === 'escola')!.anual;
    expect(depois).toBeGreaterThan(antes + 3000 * 1.05 * 12);
  });

  it('rateio fora de 100% não é salvo (regra 3)', async () => {
    await expect(
      salvarPosto(p, await dp(), novoPosto({ rateio: [{ centro: 'escola', percentual: 60 }, { centro: 'transporte', percentual: 53 }] })),
    ).rejects.toThrow(/113%/);
    expect((await lerTabela(p, Postos)).todos().some((x) => x.ficha === '9001')).toBe(false);
  });

  it('todo posto precisa de rateio, com centros que existem, e a ficha não se repete (regras 4 e 7)', async () => {
    await expect(salvarPosto(p, await dp(), novoPosto({ rateio: [] }))).rejects.toBeInstanceOf(ErroValidacaoFolha);
    await expect(salvarPosto(p, await dp(), novoPosto({ rateio: [{ centro: 'nao_existe', percentual: 100 }] }))).rejects.toThrow(/não existe/);
    await salvarPosto(p, await dp(), novoPosto());
    await expect(salvarPosto(p, await dp(), novoPosto())).rejects.toThrow(/código 9001/);
  });

  it('Diretoria e Leitura não alteram a folha', async () => {
    await expect(salvarPosto(p, await como('diretoria@exemplo.local'), novoPosto())).rejects.toBeInstanceOf(ErroPermissao);
    await expect(salvarPosto(p, await como('leitura@exemplo.local'), novoPosto())).rejects.toBeInstanceOf(ErroPermissao);
  });

  it('mudar o rateio a partir de julho preserva o primeiro semestre (regra 10)', async () => {
    const id = await salvarPosto(p, await dp(), novoPosto());
    const ficha = await fichaDoPosto(p, await dp(), id);
    await salvarPosto(p, await dp(), {
      ...novoPosto(),
      id,
      versao: ficha.posto!.versao,
      rateio: [{ centro: 'transporte', percentual: 100 }],
      vigencia: '2027-07-01',
    });
    const r = await resumoFolha(p, await financeiro());
    const transporte = r.centros.find((c) => c.codigo === 'transporte')!;
    const escola = r.centros.find((c) => c.codigo === 'escola')!;
    // O custo (com encargos) sai da Escola em julho e entra no Transporte.
    const custo = (await listarPostos(p, await dp())).postos.find((x) => x.id === id)!.custoMensal;
    const saiu = escola.mensal[5] - escola.mensal[6];
    expect(saiu).toBeGreaterThan(custo);
    expect(transporte.mensal[6] - transporte.mensal[5]).toBeCloseTo(saiu, 1);
    // Nada foi apagado: as linhas do rateio antigo continuam na planilha.
    expect((await lerTabela(p, Postos)).todos().filter((x) => x.id === id)).toHaveLength(1);
  });

  describe('vigência ao mudar o início (#385)', () => {
    const anual = async (id: string) => (await listarPostos(p, await dp())).postos.find((x) => x.id === id)!;

    it('início antes da primeira vigência ancora os valores no início', async () => {
      const id = await salvarPosto(p, await dp(), novoPosto({ inicio: '2027-01-01' }));
      const ficha = await fichaDoPosto(p, await dp(), id);
      await salvarPosto(p, await dp(), { ...novoPosto({ inicio: '2026-03-10', vigencia: '2027-01-01' }), id, versao: ficha.posto!.versao });
      const f = await fichaDoPosto(p, await dp(), id);
      expect(f.vigencia).toBe('2026-03-01');
      const comp = (await lerTabela(p, Componentes)).todos().filter((x) => x.posto_id === id);
      expect(comp.map((x) => x.vigencia).sort()).toEqual(['2026-03-01', '2027-01-01']);
    });

    it('mudar só a data grava valores e lotação novos; sem mudança nada é gravado', async () => {
      const id = await salvarPosto(p, await dp(), novoPosto());
      const ficha = await fichaDoPosto(p, await dp(), id);
      const base = { ...novoPosto({ vigencia: ficha.vigencia!.slice(0, 7) + '-01' }), id, versao: ficha.posto!.versao };
      await salvarPosto(p, await dp(), base);
      expect((await lerTabela(p, Componentes)).todos().filter((x) => x.posto_id === id)).toHaveLength(1);
      await salvarPosto(p, await dp(), { ...base, vigencia: '2021-05-01' });
      expect((await lerTabela(p, Componentes)).todos().filter((x) => x.posto_id === id)).toHaveLength(2);
      expect((await fichaDoPosto(p, await dp(), id)).vigencia).toBe('2021-05-01');
    });

    it('a Folha completa avisa quando os valores só começam depois do ano da folha', async () => {
      // Dado legado: posto ativo em 2027 cujos valores só valem a partir de 2030.
      const posto = await inserir(p, Postos, { ficha: '9100', colaborador: null, cargo: 'VAGA', departamento: null, carga_horaria: 150, inicio: '2020-02-01', observacao: null }, { email: 'dp@exemplo.local' });
      await inserir(p, Componentes, { posto_id: posto.id, vigencia: '2030-01-01', ...componentesZerados(5), salario_atual: 3000 }, { email: 'dp@exemplo.local' });
      const id = posto.id;
      expect((await anual(id)).avisoVigencia).toMatch(/^Valores a partir de 01\/2030: fora de \d{4}$/);
      const normal = await salvarPosto(p, await dp(), novoPosto({ ficha: '9002', inicio: '2020-02-01' }));
      expect((await anual(normal)).avisoVigencia).toBeNull();
    });
  });

  it('desligamento tira o custo dos meses seguintes', async () => {
    const id = await salvarPosto(p, await dp(), novoPosto());
    const ficha = await fichaDoPosto(p, await dp(), id);
    await encerrarPosto(p, await dp(), id, ficha.posto!.versao, '2027-03-20');
    const posto = (await listarPostos(p, await dp())).postos.find((x) => x.id === id)!;
    expect(posto.custoAnual).toBeCloseTo(posto.custoMensal * 3, 1);
  });
});

describe('rateio geral', () => {
  it('corrige vários postos de uma vez e zera o alerta "sem rateio"', async () => {
    const grade = await gradeDeRateio(p, await dp());
    const sem = grade.postos.filter((x) => x.situacao === 'sem_rateio');
    expect(sem).toHaveLength(2);
    const n = await salvarRateios(p, await dp(), [
      ...sem.map((x) => ({ postoId: x.id, rateio: [{ centro: 'administracao', percentual: 100 }] })),
      { postoId: grade.postos[0].id, rateio: grade.postos[0].rateio }, // sem mudança: ignorado
    ], '2027-01-01');
    expect(n).toBe(2);
    expect((await resumoFolha(p, await financeiro())).alertas?.semRateio).toBe(0);
  });

  it('recusa o lote inteiro se algum rateio não fecha 100%', async () => {
    const grade = await gradeDeRateio(p, await dp());
    const [a, b] = grade.postos;
    await expect(
      salvarRateios(p, await dp(), [
        { postoId: a.id, rateio: [{ centro: 'administracao', percentual: 100 }] },
        { postoId: b.id, rateio: [{ centro: 'administracao', percentual: 125 }] },
      ], '2027-01-01'),
    ).rejects.toThrow(/125%/);
    expect((await gradeDeRateio(p, await dp())).postos.find((x) => x.id === a.id)!.rateio).toEqual(a.rateio);
  });
});

describe('parâmetros', () => {
  it('só o Financeiro altera; o reajuste só vale a partir do mês definido', async () => {
    await expect(salvarParametros(p, await dp(), parametrosCom({ reajuste_mes: 5 }))).rejects.toBeInstanceOf(ErroPermissao);
    const antes = await resumoFolha(p, await financeiro());
    await salvarParametros(p, await financeiro(), parametrosCom({ reajuste_mes: 5 }));
    const depois = await resumoFolha(p, await financeiro());
    // Antes o reajuste valia desde janeiro; agora só a partir de maio.
    expect(depois.total.mensal[3]).toBeLessThan(antes.total.mensal[3]);
    expect(depois.total.mensal[4]).toBe(antes.total.mensal[4]);
  });
});

describe('Preparar estrutura em planilhas já em uso', () => {
  it('cria o perfil Departamento Pessoal e liga as permissões, sem duplicar ao rodar de novo', async () => {
    const perfis = (await lerTabela(p, Perfis)).todos();
    expect(perfis.filter((x) => x.codigo === 'departamento_pessoal')).toHaveLength(1);
    expect((await prepararEstrutura(p, ESTRUTURA)).registrosIniciais).toBe(0);
  });
});
