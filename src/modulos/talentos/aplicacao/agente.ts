/**
 * Agente de preenchimento (T4, ADR-044): organiza o que o candidato falou, digitou ou enviou nos campos do currículo.
 * Nunca grava currículo: devolve um rascunho que o candidato revisa e salva pelo caso de uso de sempre.
 * Só texto livre ou o arquivo do currículo vão ao serviço de IA, sem CPF nem endereço e sem nada do fit cultural.
 */
import { lerTabela, type Planilhas } from '@/nucleo/armazenamento/tabela';
import { RegistrosAuditoria } from '@/nucleo/estrutura/tabelas';
import { ErroAgente, type AgentePreenchimento, type EntradaDoAgente, type RascunhoDoCurriculo } from '../agente/contrato';
import { conferirArquivo, ErroTalentos, tipoDoArquivo } from '../dominio/regras';
import { auditar, exigirCandidato, quemFez } from './base';

/** Decisão da Diretoria (07/12/2026): 10 usos do agente por candidato por dia. */
export const LIMITE_DIARIO_DO_AGENTE = 10;
export const TEXTO_MAXIMO = 12_000;
export const TEXTO_MINIMO = 10;
export const ENTIDADE_AGENTE = 'AgentePreenchimento';
export const AVISO_FALHA = 'Não conseguimos preencher automaticamente agora. Pode preencher à mão.';

export type EntradaDoCandidato = { texto: string } | { arquivo: { mime: string; dados: Uint8Array } };

export type ResultadoDoAgente =
  | { ok: true; rascunho: RascunhoDoCurriculo; restantes: number }
  | { ok: false; aviso: string; restantes: number };

/** O "dia" do limite é o dia em Brasília (UTC-3). */
const diaDe = (d: Date) => new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 10);

async function usosDoDia(p: Planilhas, candidatoId: string, agora: Date): Promise<number> {
  const dia = diaDe(agora);
  const usuario = quemFez(candidatoId);
  return (await lerTabela(p, RegistrosAuditoria)).todos().filter((r) => r.usuario === usuario && r.entidade === ENTIDADE_AGENTE && diaDe(new Date(r.ocorrido_em)) === dia).length;
}

export async function usosRestantes(p: Planilhas, sessao: unknown, agora = new Date()): Promise<number> {
  const { candidatoId } = exigirCandidato(sessao as never);
  return Math.max(0, LIMITE_DIARIO_DO_AGENTE - (await usosDoDia(p, candidatoId, agora)));
}

function entradaConferida(e: EntradaDoCandidato): { entrada: EntradaDoAgente; origem: 'texto' | 'arquivo' } {
  if ('texto' in e) {
    const texto = e.texto.trim();
    if (texto.length < TEXTO_MINIMO) throw new ErroTalentos('Conte um pouco mais para o agente conseguir ajudar.');
    if (texto.length > TEXTO_MAXIMO) throw new ErroTalentos(`O texto passa de ${TEXTO_MAXIMO} caracteres. Envie em partes.`);
    return { entrada: { texto }, origem: 'texto' };
  }
  const erros = conferirArquivo({ mime: e.arquivo.mime, tamanho: e.arquivo.dados.length });
  if (erros.length) throw new ErroTalentos(erros.join(' '));
  const tipo = tipoDoArquivo(e.arquivo.mime);
  // Word antigo (.doc) não tem como ser lido aqui: o candidato preenche à mão ou salva como .docx ou PDF.
  if (tipo !== 'pdf' && tipo !== 'docx') throw new ErroTalentos('Este formato de Word antigo (.doc) não pode ser lido. Salve o arquivo como .docx ou PDF, ou preencha à mão.');
  return { entrada: { arquivo: { tipo, dados: e.arquivo.dados } }, origem: 'arquivo' };
}

export async function organizarComAgente(p: Planilhas, sessao: unknown, agente: AgentePreenchimento | null, e: EntradaDoCandidato, agora = new Date()): Promise<ResultadoDoAgente> {
  const { candidatoId } = exigirCandidato(sessao as never);
  if (!agente) throw new ErroTalentos('O agente de preenchimento não está ativo. Preencha o currículo à mão.');
  const { entrada, origem } = entradaConferida(e);
  const usados = await usosDoDia(p, candidatoId, agora);
  if (usados >= LIMITE_DIARIO_DO_AGENTE) throw new ErroTalentos(`Você já usou o agente ${LIMITE_DIARIO_DO_AGENTE} vezes hoje. Amanhã ele volta, e você pode preencher à mão agora.`);
  // O uso conta antes da chamada: o serviço cobra mesmo quando a resposta falha.
  await auditar(p, candidatoId, 'inclusao', ENTIDADE_AGENTE, candidatoId, [origem], agora);
  const restantes = LIMITE_DIARIO_DO_AGENTE - usados - 1;
  try {
    return { ok: true, rascunho: await agente.organizar(entrada), restantes };
  } catch (erro) {
    if (!(erro instanceof ErroAgente)) console.error('Agente de preenchimento falhou.', erro instanceof Error ? erro.name : 'erro');
    return { ok: false, aviso: AVISO_FALHA, restantes };
  }
}
