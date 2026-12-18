/**
 * Rotina de cobrança da rede (ADR-048, #357, entrega 3): avisos de vencimento e suspensão automática.
 *
 * Regras (todas idempotentes: rodar duas vezes no mesmo dia não repete e-mail nem suspensão):
 * - No dia do vencimento (ou no primeiro dia em que a rotina rodar depois dele) sai o 1º aviso ao contato de cobrança.
 * - No último dia da tolerância (vencimento + 5) sai o 2º aviso, dizendo que a suspensão ocorre à meia-noite.
 * - Com hoje > vencimento + 5, a instituição ATIVA é suspensa (usuário `sistema`) e marcada "por falta de pagamento".
 * - Só atua em instituição ativa com assinatura e primeiro pagamento; nunca em isenta, em preparação nem suspensa à mão.
 * - A falha de uma instituição não impede as outras. Mensagem e auditoria nunca trazem valor cobrado.
 * - Sem e-mail de envio ou com erro no envio, o aviso não é marcado como enviado e a rotina tenta de novo.
 */
import type { Autorizador } from '@/nucleo/acesso/autorizador';
import { atualizar, lerTabela, type Dados } from '@/nucleo/dados/tabela';
import { registrarAuditoria } from '@/nucleo/auditoria/auditoria';
import type { EnviadorDeEmail } from '@/nucleo/email/email';
import { DIAS_DE_TOLERANCIA, diasEntre, hojeEmBrasilia, somarDias } from './assinatura';
import { autorizadorDaRede, mudarSituacao } from './rede';
import { Assinaturas, Instituicoes } from './tabelas';

export const USUARIO_SISTEMA = 'sistema';

const dataBr = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

export const ASSUNTO_AVISO_VENCIMENTO = 'Elo: o plano da instituição vence hoje';
export const ASSUNTO_AVISO_SUSPENSAO = 'Elo: o acesso será suspenso à meia-noite';

export function textoDoAvisoDeVencimento(nome: string, vencimento: string): string {
  return `O plano do Elo da instituição ${nome} venceu em ${dataBr(vencimento)}.\n\nO acesso continua normal por ${DIAS_DE_TOLERANCIA} dias. Para não perder o acesso, registre o pagamento com a Administração da rede.\n\nNão é preciso responder a este e-mail.`;
}

export function textoDoAvisoDeSuspensao(nome: string, vencimento: string): string {
  return `O plano do Elo da instituição ${nome} venceu em ${dataBr(vencimento)} e o pagamento ainda não foi registrado.\n\nO acesso será suspenso à meia-noite de hoje. Os dados continuam guardados; ao regularizar o pagamento com a Administração da rede, o acesso volta sozinho.\n\nNão é preciso responder a este e-mail.`;
}

/** Último dia com acesso: depois dele a rotina suspende. */
export const ultimoDiaDoAcesso = (vencimento: string) => somarDias(vencimento, DIAS_DE_TOLERANCIA);

/** Texto da faixa de aviso para a Administração da instituição (item 5 da especificação). Nulo = sem aviso. */
export function avisoDoPlano(situacao: string, vencimento: string | null): string | null {
  if (!vencimento) return null;
  if (situacao === 'vence_hoje') return 'O plano vence hoje. Fale com a Administração da rede para registrar o pagamento.';
  if (situacao === 'em_tolerancia' || situacao === 'vencida')
    return `O plano venceu em ${dataBr(vencimento).slice(0, 5)}. O acesso será suspenso em ${dataBr(somarDias(ultimoDiaDoAcesso(vencimento), 1)).slice(0, 5)} se o pagamento não for registrado. Fale com a Administração da rede.`;
  return null;
}

/** Título da faixa de aviso: "Plano vence hoje" no dia do vencimento, "Plano vencido" depois dele (decisão da Diretoria, 18/12/2026). */
export const tituloDoAvisoDoPlano = (situacao: string) => (situacao === 'vence_hoje' ? 'Plano vence hoje' : 'Plano vencido');

export interface MeiosDeCobranca {
  /** O enviador de e-mail da instituição (código); null quando ela não tem e-mail de envio. */
  enviadorDe(codigo: string): EnviadorDeEmail | null;
}

export async function rodarCobranca(p: Dados, meios: MeiosDeCobranca, hoje = hojeEmBrasilia()): Promise<Record<string, number>> {
  const r = { avisosDeVencimento: 0, avisosDeSuspensao: 0, suspensas: 0, semEmail: 0, falhas: 0 };
  const sistema: Autorizador = await autorizadorDaRede(p, USUARIO_SISTEMA, [USUARIO_SISTEMA]);
  const [assinaturas, instituicoes] = await Promise.all([lerTabela(p, Assinaturas), lerTabela(p, Instituicoes)]);
  for (const a of assinaturas.ativos()) {
    const inst = instituicoes.ativos().find((i) => i.codigo === a.instituicao);
    if (!inst || inst.situacao !== 'ativa' || !a.vencimento) continue;
    try {
      const dias = diasEntre(a.vencimento, hoje);
      if (dias < 0) continue;
      if (dias > DIAS_DE_TOLERANCIA) {
        await mudarSituacao(p, sistema, inst.id, inst.versao, 'suspensa', 'falta_de_pagamento');
        const atual = (await lerTabela(p, Assinaturas)).porId(a.id)!;
        await atualizar(p, Assinaturas, atual.id, atual.versao, { suspensa_por_falta_de_pagamento: true } as never, { email: USUARIO_SISTEMA });
        await registrarAuditoria(p, { usuario: USUARIO_SISTEMA, acao: 'alteracao', entidade: 'Assinaturas', registroId: a.id, detalhes: { colunas: ['suspensa_por_falta_de_pagamento'], motivo: 'falta_de_pagamento' } });
        r.suspensas++;
        continue;
      }
      const enviar = async (assunto: string, texto: string, campo: 'aviso_vencimento_em' | 'aviso_suspensao_em') => {
        const enviador = meios.enviadorDe(a.instituicao);
        if (!enviador) {
          r.semEmail++;
          return false;
        }
        await enviador.enviar({ para: [a.contato_cobranca], assunto, texto });
        const atual = (await lerTabela(p, Assinaturas)).porId(a.id)!;
        await atualizar(p, Assinaturas, atual.id, atual.versao, { [campo]: hoje } as never, { email: USUARIO_SISTEMA });
        await registrarAuditoria(p, { usuario: USUARIO_SISTEMA, acao: 'alteracao', entidade: 'Assinaturas', registroId: a.id, detalhes: { colunas: [campo] } });
        return true;
      };
      if (!a.aviso_vencimento_em && (await enviar(ASSUNTO_AVISO_VENCIMENTO, textoDoAvisoDeVencimento(inst.nome, a.vencimento), 'aviso_vencimento_em'))) r.avisosDeVencimento++;
      if (dias === DIAS_DE_TOLERANCIA && !(await lerTabela(p, Assinaturas)).porId(a.id)!.aviso_suspensao_em && (await enviar(ASSUNTO_AVISO_SUSPENSAO, textoDoAvisoDeSuspensao(inst.nome, a.vencimento), 'aviso_suspensao_em'))) r.avisosDeSuspensao++;
    } catch {
      r.falhas++;
    }
  }
  return r;
}
