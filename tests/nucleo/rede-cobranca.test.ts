/**
 * Cobrança da rede (ADR-048, #357, entrega 3): avisos de vencimento, suspensão automática e reativação ao pagar.
 * Idempotente, por instituição, e sem valores nas mensagens.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Autorizador } from '@/nucleo/acesso/autorizador';
import { lerTabela, type Dados } from '@/nucleo/dados/tabela';
import { RegistrosAuditoria } from '@/nucleo/estrutura/tabelas';
import { EnviadorMemoria } from '@/nucleo/email/email';
import { marcarPagamento, salvarAssinatura, somarDias } from '@/nucleo/rede/assinatura';
import { avisoDoPlano, rodarCobranca, tituloDoAvisoDoPlano } from '@/nucleo/rede/cobranca';
import { autorizadorDaRede, mudarSituacao, salvarInstituicao } from '@/nucleo/rede/rede';
import { Assinaturas, Instituicoes } from '@/nucleo/rede/tabelas';
import { redeDeTeste } from '../apoio/rede-teste';

let n = 0;
const base = () => ({ nome: 'Instituição Exemplo', pasta: `pasta${String(++n).padStart(2, '0')}11111111111111111`, unidades: [{ codigo: 'sede', nome: 'Sede' }] });
const dados = (codigo: string) => ({ ...base(), codigo, dominio: `${codigo}.org.br`, enderecos: [`elo.${codigo}.org.br`], administradoresIniciais: [`ti@${codigo}.org.br`] });
const assinatura = { plano: 'basico', ciclo: 'mensal', complementos: [] as string[], contatoCobranca: 'cobranca@exemplo.org.br' };
const PAGO_EM = '2026-12-01'; // vence em 2026-12-31 (mensal)

let rede: Dados;
let quem: Autorizador;
let enviador: EnviadorMemoria | null;
const meios = { enviadorDe: () => enviador };

const instituicao = async (codigo = 'exemplo') => (await lerTabela(rede, Instituicoes)).ativos().find((i) => i.codigo === codigo)!;
const assin = async (codigo = 'exemplo') => (await lerTabela(rede, Assinaturas)).ativos().find((a) => a.instituicao === codigo)!;

async function ativar(codigo = 'exemplo', pagoEm = PAGO_EM) {
  await salvarInstituicao(rede, quem, dados(codigo));
  await salvarAssinatura(rede, quem, codigo, assinatura);
  await marcarPagamento(rede, quem, codigo, { recebidoEm: pagoEm }, pagoEm);
  const i = await instituicao(codigo);
  await mudarSituacao(rede, quem, i.id, i.versao, 'ativa');
}

beforeEach(async () => {
  rede = await redeDeTeste();
  quem = await autorizadorDaRede(rede, 'rede@operadora.org', ['rede@operadora.org']);
  enviador = new EnviadorMemoria('nao-responda@exemplo.org.br');
  await ativar();
});

describe('rotina de cobrança', () => {
  it('antes do vencimento não faz nada', async () => {
    const r = await rodarCobranca(rede, meios, '2026-12-30');
    expect(r).toMatchObject({ avisosDeVencimento: 0, avisosDeSuspensao: 0, suspensas: 0 });
    expect(enviador!.enviadas).toHaveLength(0);
  });

  it('no dia do vencimento manda o 1º aviso ao contato de cobrança, uma vez só', async () => {
    expect((await rodarCobranca(rede, meios, '2026-12-31')).avisosDeVencimento).toBe(1);
    expect((await rodarCobranca(rede, meios, '2026-12-31')).avisosDeVencimento).toBe(0);
    expect((await rodarCobranca(rede, meios, '2027-01-01')).avisosDeVencimento).toBe(0);
    expect(enviador!.enviadas).toHaveLength(1);
    expect(enviador!.enviadas[0].para).toEqual(['cobranca@exemplo.org.br']);
    expect(enviador!.enviadas[0].texto).not.toMatch(/R\$|valor/i);
    expect((await assin()).aviso_vencimento_em).toBe('2026-12-31');
  });

  it('no 5º dia manda o 2º aviso, uma vez só, e ainda não suspende', async () => {
    await rodarCobranca(rede, meios, '2026-12-31');
    const r = await rodarCobranca(rede, meios, '2027-01-05');
    expect(r).toMatchObject({ avisosDeSuspensao: 1, suspensas: 0 });
    expect((await rodarCobranca(rede, meios, '2027-01-05')).avisosDeSuspensao).toBe(0);
    expect(enviador!.enviadas.map((m) => m.assunto)).toEqual(['Elo: o plano da instituição vence hoje', 'Elo: o acesso será suspenso à meia-noite']);
    expect((await instituicao()).situacao).toBe('ativa');
  });

  it('no 6º dia suspende, marca a falta de pagamento e audita como sistema; duas vezes não repete', async () => {
    expect((await rodarCobranca(rede, meios, '2027-01-06')).suspensas).toBe(1);
    expect((await instituicao()).situacao).toBe('suspensa');
    expect((await assin()).suspensa_por_falta_de_pagamento).toBe(true);
    expect((await rodarCobranca(rede, meios, '2027-01-06')).suspensas).toBe(0);
    const auditoria = (await lerTabela(rede, RegistrosAuditoria)).ativos().filter((r) => r.usuario === 'sistema');
    expect(auditoria.length).toBeGreaterThan(0);
    expect(JSON.stringify(auditoria)).toContain('falta_de_pagamento');
  });

  it('sem e-mail de envio não marca o aviso (tenta de novo) mas suspende mesmo assim', async () => {
    enviador = null;
    const r = await rodarCobranca(rede, meios, '2026-12-31');
    expect(r.semEmail).toBe(1);
    expect((await assin()).aviso_vencimento_em).toBeNull();
    expect((await rodarCobranca(rede, meios, '2027-01-06')).suspensas).toBe(1);
  });

  it('erro no envio conta como falha e tenta de novo na próxima rodada', async () => {
    enviador!.falhar = 'sem conexão';
    expect((await rodarCobranca(rede, meios, '2026-12-31')).falhas).toBe(1);
    expect((await assin()).aviso_vencimento_em).toBeNull();
    enviador!.falhar = null;
    expect((await rodarCobranca(rede, meios, '2026-12-31')).avisosDeVencimento).toBe(1);
  });

  it('a falha de uma instituição não impede as outras', async () => {
    await ativar('outra', PAGO_EM);
    const enviadores = { exemplo: new EnviadorMemoria('a@exemplo.org.br'), outra: new EnviadorMemoria('b@exemplo.org.br') };
    enviadores.exemplo.falhar = 'erro';
    const r = await rodarCobranca(rede, { enviadorDe: (c) => enviadores[c as 'exemplo' | 'outra'] }, '2026-12-31');
    expect(r).toMatchObject({ falhas: 1, avisosDeVencimento: 1 });
  });

  it('nunca atua em isenta, em preparação nem em suspensão feita à mão', async () => {
    await salvarInstituicao(rede, quem, dados('preparo'));
    await salvarInstituicao(rede, quem, dados('isenta'));
    const i = await instituicao();
    await mudarSituacao(rede, quem, i.id, i.versao, 'suspensa');
    const r = await rodarCobranca(rede, meios, '2027-02-01');
    expect(r).toMatchObject({ suspensas: 0, avisosDeVencimento: 0 });
    expect((await assin()).suspensa_por_falta_de_pagamento).toBe(false);
  });
});

describe('reativação ao pagar', () => {
  it('marcar pagamento reativa quem foi suspensa por falta de pagamento e limpa os avisos', async () => {
    await rodarCobranca(rede, meios, '2026-12-31');
    await rodarCobranca(rede, meios, '2027-01-06');
    const r = await marcarPagamento(rede, quem, 'exemplo', { recebidoEm: '2027-01-07' }, '2027-01-07');
    expect(r.reativada).toBe(true);
    expect((await instituicao()).situacao).toBe('ativa');
    const a = await assin();
    expect(a.suspensa_por_falta_de_pagamento).toBe(false);
    expect(a.aviso_vencimento_em).toBeNull();
    expect(a.vencimento).toBe(somarDias('2027-01-07', 30));
  });

  it('suspensão feita à mão nunca é desfeita pelo pagamento', async () => {
    const i = await instituicao();
    await mudarSituacao(rede, quem, i.id, i.versao, 'suspensa');
    const r = await marcarPagamento(rede, quem, 'exemplo', { recebidoEm: '2027-01-07' }, '2027-01-07');
    expect(r.reativada).toBe(false);
    expect((await instituicao()).situacao).toBe('suspensa');
  });

  it('reativar à mão tira a marca de falta de pagamento', async () => {
    await rodarCobranca(rede, meios, '2027-01-06');
    const i = await instituicao();
    await mudarSituacao(rede, quem, i.id, i.versao, 'ativa');
    expect((await assin()).suspensa_por_falta_de_pagamento).toBe(false);
  });
});

describe('faixa de aviso', () => {
  it('só avisa no vencimento e na tolerância, sem valores', () => {
    expect(avisoDoPlano('em_dia', '2026-12-31')).toBeNull();
    expect(avisoDoPlano('isenta', null)).toBeNull();
    expect(avisoDoPlano('vence_hoje', '2026-12-31')).toMatch(/vence hoje/);
    expect(avisoDoPlano('em_tolerancia', '2026-12-31')).toBe('O plano venceu em 31/12. O acesso será suspenso em 06/01 se o pagamento não for registrado. Fale com a Administração da rede.');
  });

  it('o título diz se vence hoje ou se já venceu', () => {
    expect(tituloDoAvisoDoPlano('vence_hoje')).toBe('Plano vence hoje');
    expect(tituloDoAvisoDoPlano('em_tolerancia')).toBe('Plano vencido');
    expect(tituloDoAvisoDoPlano('vencida')).toBe('Plano vencido');
  });
});
