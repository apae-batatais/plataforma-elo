/**
 * Retenção (decisão 7 da Diretoria, ADR-041): candidato sem atividade há 24 meses é anonimizado e o arquivo
 * de currículo enviado é apagado do Drive — a única exceção a "nada é apagado" do Talentos.
 *
 * Ordem: primeiro o Drive; só depois o banco. Se o Drive falhar, nada do banco muda e a rotina tenta de novo.
 * Cada passo do banco é repetível; o candidato só vira "anonimizado" no último passo, então uma falha no meio
 * é refeita inteira na rodada seguinte. Um candidato que falha não impede os outros.
 */
import type { ArmazenamentoArquivos } from '@/nucleo/armazenamento/arquivos';
import { atualizar, lerTabelas, type Planilhas } from '@/nucleo/armazenamento/tabela';
import { registrarAuditoria } from '@/nucleo/auditoria/auditoria';
import { ArquivosCurriculo, Candidatos, Curriculos, Experiencias, Formacoes, TokensCandidato } from '../dados/tabelas';
import { LIMITES } from '../dominio/regras';

const SISTEMA = 'sistema';

export function limiteDeAtividade(agora: Date): Date {
  const d = new Date(agora);
  d.setUTCMonth(d.getUTCMonth() - LIMITES.mesesSemAtividade);
  return d;
}

export async function anonimizarVencidos(p: Planilhas, arquivos: ArmazenamentoArquivos | null, agora = new Date()): Promise<{ anonimizados: number; falhas: number }> {
  const corte = limiteDeAtividade(agora).toISOString();
  const [candidatos] = await lerTabelas(p, [Candidatos] as const);
  // Candidatura em andamento também segura a anonimização, mas só passa a existir na T3.
  const vencidos = candidatos.todos().filter((c) => !c.anonimizado_em && c.ultima_atividade_em < corte);
  let anonimizados = 0;
  let falhas = 0;
  for (const c of vencidos) {
    try {
      await anonimizar(p, arquivos, c.id, agora);
      anonimizados++;
    } catch {
      falhas++;
    }
  }
  return { anonimizados, falhas };
}

async function anonimizar(p: Planilhas, arquivos: ArmazenamentoArquivos | null, candidatoId: string, agora: Date) {
  const autoria = { email: SISTEMA, agora: () => agora };
  const instante = agora.toISOString();
  const [tokens, curriculos, formacoes, experiencias, arqs, candidatos] = await lerTabelas(p, [TokensCandidato, Curriculos, Formacoes, Experiencias, ArquivosCurriculo, Candidatos] as const);
  const doCandidato = <T extends { candidato_id: string }>(l: T[]) => l.filter((x) => x.candidato_id === candidatoId);

  // 1. Drive primeiro. Sem como apagar (ou erro), lança e o banco não muda.
  const comArquivo = doCandidato(arqs.todos()).filter((a) => a.drive_id);
  if (comArquivo.length) {
    if (!arquivos?.apagar) throw new Error('Sem como apagar o arquivo.');
    for (const a of comArquivo) await arquivos.apagar(a.drive_id!);
  }

  // 2. Banco, cada passo repetível.
  for (const t of doCandidato(tokens.todos()).filter((x) => !x.usado_em)) await atualizar(p, TokensCandidato, t.id, t.versao, { usado_em: instante }, autoria);
  for (const c of doCandidato(curriculos.todos())) await atualizar(p, Curriculos, c.id, c.versao, { resumo: null, telefone: null, cidade: null }, autoria);
  for (const f of doCandidato(formacoes.todos())) await atualizar(p, Formacoes, f.id, f.versao, { curso: null, instituicao_ensino: null }, autoria);
  for (const x of doCandidato(experiencias.todos())) await atualizar(p, Experiencias, x.id, x.versao, { empresa: null, cargo: null, atividades: null }, autoria);
  for (const a of comArquivo) await atualizar(p, ArquivosCurriculo, a.id, a.versao, { drive_id: null, nome_original: null, apagado_em: instante }, autoria);

  // 3. Por último, o candidato: daqui em diante a conta nunca mais entra.
  const c = candidatos.porId(candidatoId)!;
  await atualizar(
    p,
    Candidatos,
    c.id,
    c.versao,
    { nome: 'Candidato anônimo', email: null, senha_hash: null, confirmado: false, anonimizado_em: instante },
    autoria,
  );
  await registrarAuditoria(p, { usuario: SISTEMA, acao: 'alteracao', entidade: 'Candidatos', registroId: candidatoId, detalhes: { motivo: 'anonimizacao_por_retencao', colunas: ['nome', 'email', 'senha_hash', 'confirmado', 'anonimizado_em'] } }, agora);
}
