/**
 * Assinatura e pagamento da Rede (ADR-048, #357, entrega 1): vencimento calculado, estorno, ativar exige pagamento,
 * e só a Administração da rede mexe. Banco da rede em PGlite com a migração 0002.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { Autorizador, ErroPermissao } from '@/nucleo/acesso/autorizador';
import { lerTabela, type Planilhas } from '@/nucleo/armazenamento/tabela';
import { RegistrosAuditoria } from '@/nucleo/estrutura/tabelas';
import {
  assinaturasDaRede,
  contagemDeAtencao,
  estornarUltimoPagamento,
  historicoDePagamentos,
  marcarPagamento,
  novoVencimento,
  salvarAssinatura,
  situacaoDoPagamento,
  somarDias,
  somarUmAno,
} from '@/nucleo/rede/assinatura';
import { appsLiberados, appsQueSaem } from '@/nucleo/rede/planos';
import { autorizadorDaRede, ErroRede, mudarSituacao, painelDaRede, salvarInstituicao } from '@/nucleo/rede/rede';
import { redeDeTeste } from '../apoio/rede-teste';

const dados = {
  codigo: 'exemplo',
  nome: 'Instituição Exemplo',
  dominio: 'exemplo.org.br',
  enderecos: ['elo.exemplo.org.br'],
  pasta: 'pasta1111111111111111111',
  administradoresIniciais: ['ti@exemplo.org.br'],
  unidades: [{ codigo: 'sede', nome: 'Sede' }],
};
const assinatura = { plano: 'basico', ciclo: 'mensal', complementos: [] as string[], contatoCobranca: 'cobranca@exemplo.org.br' };

let rede: Planilhas;
let quem: Autorizador;

beforeEach(async () => {
  rede = await redeDeTeste();
  quem = await autorizadorDaRede(rede, 'rede@operadora.org', ['rede@operadora.org']);
  await salvarInstituicao(rede, quem, dados);
});

describe('regras de data e vencimento', () => {
  it('calcula a situação do pagamento com 5 dias de tolerância', () => {
    const v = '2026-12-10';
    expect(situacaoDoPagamento(null, '2026-12-10')).toBe('sem_pagamento');
    expect(situacaoDoPagamento(v, '2026-12-09')).toBe('em_dia');
    expect(situacaoDoPagamento(v, '2026-12-10')).toBe('vence_hoje');
    expect(situacaoDoPagamento(v, '2026-12-11')).toBe('em_tolerancia');
    expect(situacaoDoPagamento(v, '2026-12-15')).toBe('em_tolerancia');
    expect(situacaoDoPagamento(v, '2026-12-16')).toBe('vencida');
    expect(situacaoDoPagamento(v, '2026-12-16', false)).toBe('isenta');
  });

  it('soma 30 dias no mensal e 1 ano no anual, a partir do recebimento', () => {
    expect(novoVencimento('mensal', '2026-12-14', null)).toBe('2027-01-13');
    expect(novoVencimento('anual', '2026-12-14', null)).toBe('2027-12-14');
    expect(novoVencimento('mensal', '2026-12-14', '2026-12-01')).toBe('2027-01-13');
  });

  it('pagamento adiantado soma ao vencimento atual', () => {
    expect(novoVencimento('mensal', '2026-12-14', '2026-12-20')).toBe('2027-01-19');
    expect(novoVencimento('anual', '2026-12-14', '2026-12-20')).toBe('2027-12-20');
  });

  it('ano bissexto e virada de mês', () => {
    expect(somarUmAno('2028-02-29')).toBe('2029-02-28');
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('planos', () => {
  it('Intermediário inclui o Básico mais Orçamento; Avançado inclui tudo; complemento vale em qualquer plano', () => {
    expect(appsLiberados('basico', [])).toEqual(['requisicoes', 'comunicacao', 'conhecimento']);
    expect(appsLiberados('intermediario', [])).toContain('orcamento');
    expect(appsLiberados('avancado', [])).toEqual(expect.arrayContaining(['projetos', 'parcerias', 'talentos', 'orcamento']));
    expect(appsLiberados('basico', ['saude'])).toContain('saude');
    expect(appsLiberados('basico', ['saude'])).not.toContain('orcamento');
    expect(appsQueSaem({ plano: 'avancado', complementos: ['saude'] }, { plano: 'basico', complementos: [] })).toEqual(['orcamento', 'projetos', 'parcerias', 'talentos', 'saude']);
  });
});

describe('assinatura e pagamento', () => {
  it('cadastra a assinatura sem vencimento e audita só as colunas', async () => {
    await salvarAssinatura(rede, quem, 'exemplo', assinatura);
    const a = (await assinaturasDaRede(rede, quem, '2026-12-14')).get('exemplo');
    expect(a?.situacao).toBe('sem_pagamento');
    expect(a?.vencimento).toBeNull();
    const auditoria = JSON.stringify((await lerTabela(rede, RegistrosAuditoria)).ativos());
    expect(auditoria).toContain('Assinaturas');
    expect(auditoria).not.toContain('cobranca@exemplo.org.br');
  });

  it('exige plano, ciclo e e-mail válido', async () => {
    await expect(salvarAssinatura(rede, quem, 'exemplo', { ...assinatura, plano: 'ouro' })).rejects.toThrow(ErroRede);
    await expect(salvarAssinatura(rede, quem, 'exemplo', { ...assinatura, ciclo: 'semanal' })).rejects.toThrow(ErroRede);
    await expect(salvarAssinatura(rede, quem, 'exemplo', { ...assinatura, contatoCobranca: 'sem-arroba' })).rejects.toThrow(/e-mail/);
    await expect(salvarAssinatura(rede, quem, 'nao-existe', assinatura)).rejects.toThrow(/não encontrada/);
  });

  it('mudar de plano avisa quais apps saem e não mexe no vencimento', async () => {
    await salvarAssinatura(rede, quem, 'exemplo', { ...assinatura, plano: 'avancado' });
    await marcarPagamento(rede, quem, 'exemplo', { recebidoEm: '2026-12-14' }, '2026-12-14');
    const r = await salvarAssinatura(rede, quem, 'exemplo', assinatura);
    expect(r.appsQueSaem).toEqual(['orcamento', 'projetos', 'parcerias', 'talentos']);
    expect((await assinaturasDaRede(rede, quem, '2026-12-14')).get('exemplo')?.vencimento).toBe('2027-01-13');
  });

  it('marcar pagamento calcula o vencimento, grava o histórico e o valor é opcional', async () => {
    await salvarAssinatura(rede, quem, 'exemplo', assinatura);
    const r = await marcarPagamento(rede, quem, 'exemplo', { valorReais: '150,50' }, '2026-12-14');
    expect(r.novoVencimento).toBe('2027-01-13');
    const h = await historicoDePagamentos(rede, quem, 'exemplo');
    expect(h).toHaveLength(1);
    expect(h[0]).toMatchObject({ tipo: 'pagamento', recebidoEm: '2026-12-14', valorCentavos: 15050, vencimentoAnterior: null, novoVencimento: '2027-01-13', registradoPor: 'rede@operadora.org' });
    const auditoria = JSON.stringify((await lerTabela(rede, RegistrosAuditoria)).ativos());
    expect(auditoria).not.toContain('15050');
  });

  it('pagamento adiantado soma ao vencimento e data futura é recusada', async () => {
    await salvarAssinatura(rede, quem, 'exemplo', assinatura);
    await marcarPagamento(rede, quem, 'exemplo', {}, '2026-12-14');
    await marcarPagamento(rede, quem, 'exemplo', {}, '2026-12-15');
    expect((await assinaturasDaRede(rede, quem, '2026-12-15')).get('exemplo')?.vencimento).toBe('2027-02-12');
    await expect(marcarPagamento(rede, quem, 'exemplo', { recebidoEm: '2027-01-01' }, '2026-12-15')).rejects.toThrow(/futuro/);
    await expect(marcarPagamento(rede, quem, 'exemplo', { valorReais: 'abc' }, '2026-12-15')).rejects.toThrow(/valor/);
  });

  it('sem assinatura não há pagamento a marcar', async () => {
    await expect(marcarPagamento(rede, quem, 'exemplo', {}, '2026-12-14')).rejects.toThrow(/Cadastre o plano/);
  });

  it('estorna do último para o primeiro, devolvendo o vencimento anterior, sem apagar nada', async () => {
    await salvarAssinatura(rede, quem, 'exemplo', assinatura);
    await marcarPagamento(rede, quem, 'exemplo', {}, '2026-12-14');
    await marcarPagamento(rede, quem, 'exemplo', {}, '2027-01-13');
    expect((await estornarUltimoPagamento(rede, quem, 'exemplo', '2027-01-14')).vencimento).toBe('2027-01-13');
    const h = await historicoDePagamentos(rede, quem, 'exemplo');
    expect(h).toHaveLength(3);
    expect(h.filter((x) => x.estornado)).toHaveLength(1);
    expect((await estornarUltimoPagamento(rede, quem, 'exemplo', '2027-01-14')).vencimento).toBeNull();
    await expect(estornarUltimoPagamento(rede, quem, 'exemplo', '2027-01-14')).rejects.toThrow(/Não há pagamento/);
    expect((await assinaturasDaRede(rede, quem, '2027-01-14')).get('exemplo')?.situacao).toBe('sem_pagamento');
  });

  it('ativar exige o primeiro pagamento quando há assinatura; sem assinatura (isenta) ativa como sempre', async () => {
    const lida = async () => (await painelDaRede(rede, quem)).instituicoes[0];
    let i = await lida();
    await mudarSituacao(rede, quem, i.id, i.versao, 'ativa');
    expect((await lida()).situacao).toBe('ativa');
    i = await lida();
    await mudarSituacao(rede, quem, i.id, i.versao, 'preparacao');

    await salvarAssinatura(rede, quem, 'exemplo', assinatura);
    i = await lida();
    await expect(mudarSituacao(rede, quem, i.id, i.versao, 'ativa')).rejects.toThrow('Marque o pagamento do primeiro ciclo antes de ativar.');
    await marcarPagamento(rede, quem, 'exemplo', {}, '2026-12-14');
    await mudarSituacao(rede, quem, i.id, i.versao, 'ativa');
    expect((await lida()).situacao).toBe('ativa');
  });

  it('conta as que precisam de atenção: em atraso e as que vencem em 7 dias', async () => {
    await salvarAssinatura(rede, quem, 'exemplo', assinatura);
    await marcarPagamento(rede, quem, 'exemplo', {}, '2026-12-14');
    const c = async (hoje: string) => contagemDeAtencao((await assinaturasDaRede(rede, quem, hoje)).values());
    expect(await c('2026-12-15')).toEqual({ emAtraso: 0, vencemEm7Dias: 0 });
    expect(await c('2027-01-08')).toEqual({ emAtraso: 0, vencemEm7Dias: 1 });
    expect(await c('2027-01-14')).toEqual({ emAtraso: 1, vencemEm7Dias: 0 });
  });
});

describe('quem pode mexer', () => {
  it('quem não é da Administração da rede não vê nem altera assinatura ou pagamento', async () => {
    await salvarAssinatura(rede, quem, 'exemplo', assinatura);
    const estranho = await autorizadorDaRede(rede, 'outra@exemplo.org.br', []);
    await expect(salvarAssinatura(rede, estranho, 'exemplo', assinatura)).rejects.toThrow(ErroPermissao);
    await expect(marcarPagamento(rede, estranho, 'exemplo', {}, '2026-12-14')).rejects.toThrow(ErroPermissao);
    await expect(estornarUltimoPagamento(rede, estranho, 'exemplo')).rejects.toThrow(ErroPermissao);
    await expect(assinaturasDaRede(rede, estranho)).rejects.toThrow(ErroPermissao);
    await expect(historicoDePagamentos(rede, estranho, 'exemplo')).rejects.toThrow(ErroPermissao);
  });
});
