/**
 * Meu currículo (T1): o candidato lê e grava só o próprio. O id do candidato vem da sessão e é conferido
 * dentro de cada leitura e gravação; nenhum id vindo do cliente decide "de quem" é o dado (ADR-041).
 * Itens retirados da lista ficam com `ativo = FALSE` (nada é apagado).
 */
import type { ArmazenamentoArquivos } from '@/nucleo/armazenamento/arquivos';
import { atualizar, inserir, lerTabelas, type Planilhas } from '@/nucleo/armazenamento/tabela';
import { ArquivosCurriculo, Candidatos, Curriculos, Experiencias, Formacoes } from '../dados/tabelas';
import { conferirArquivo, conferirCurriculo, ErroTalentos, tipoDoArquivo, type ExperienciaEntrada, type FormacaoEntrada } from '../dominio/regras';
import { auditar, autoriaDe, exigirCandidato } from './base';

export interface DadosDoCurriculo {
  /** Versão lida da tela (vazia na primeira gravação); duas gravações com a mesma versão: só uma vale. */
  versao: number | null;
  resumo: string;
  telefone: string;
  cidade: string;
  formacoes: FormacaoEntrada[];
  experiencias: ExperienciaEntrada[];
}

const vazioParaNulo = (s: string | null | undefined) => (s && s.trim() ? s.trim() : null);

export async function lerMeuCurriculo(p: Planilhas, sessao: unknown) {
  const { candidatoId } = exigirCandidato(sessao as never);
  const [curriculos, formacoes, experiencias, arquivos] = await lerTabelas(p, [Curriculos, Formacoes, Experiencias, ArquivosCurriculo] as const);
  const meu = curriculos.ativos().find((c) => c.candidato_id === candidatoId) ?? null;
  const arquivo = arquivos.ativos().find((a) => a.candidato_id === candidatoId && !a.apagado_em) ?? null;
  return {
    curriculo: meu ? { versao: meu.versao, resumo: meu.resumo ?? '', telefone: meu.telefone ?? '', cidade: meu.cidade ?? '' } : null,
    formacoes: formacoes.ativos().filter((f) => f.candidato_id === candidatoId),
    experiencias: experiencias.ativos().filter((x) => x.candidato_id === candidatoId),
    // O código do arquivo no Drive nunca sai daqui.
    arquivo: arquivo ? { nome: arquivo.nome_original ?? 'currículo', tipo: arquivo.tipo, enviadoEm: arquivo.enviado_em } : null,
  };
}

export async function salvarMeuCurriculo(p: Planilhas, sessao: unknown, dados: DadosDoCurriculo, agora = new Date()): Promise<void> {
  const { candidatoId } = exigirCandidato(sessao as never);
  const erros = conferirCurriculo(dados);
  if (erros.length) throw new ErroTalentos(erros.join(' '));
  const autoria = autoriaDe(candidatoId, agora);
  const [curriculos, formacoes, experiencias, candidatos] = await lerTabelas(p, [Curriculos, Formacoes, Experiencias, Candidatos] as const);

  const campos = { resumo: vazioParaNulo(dados.resumo), telefone: vazioParaNulo(dados.telefone), cidade: vazioParaNulo(dados.cidade) };
  const atual = curriculos.todos().find((c) => c.candidato_id === candidatoId);
  if (!atual) {
    const novo = await inserir(p, Curriculos, { candidato_id: candidatoId, ...campos }, autoria);
    await auditar(p, candidatoId, 'inclusao', 'Curriculos', novo.id, Object.keys(campos), agora);
  } else {
    const r = await atualizar(p, Curriculos, atual.id, dados.versao ?? 0, campos, autoria);
    if (r.colunasAlteradas.length) await auditar(p, candidatoId, 'alteracao', 'Curriculos', atual.id, r.colunasAlteradas, agora);
  }

  await reconciliar(p, Formacoes, 'Formacoes', formacoes.todos().filter((f) => f.candidato_id === candidatoId), dados.formacoes, candidatoId, agora, (f) => ({
    curso: vazioParaNulo(f.curso),
    instituicao_ensino: vazioParaNulo(f.instituicao_ensino),
    nivel: f.nivel,
    situacao: f.situacao,
    inicio: f.inicio || null,
    fim: f.fim || null,
  }));
  await reconciliar(p, Experiencias, 'Experiencias', experiencias.todos().filter((x) => x.candidato_id === candidatoId), dados.experiencias, candidatoId, agora, (x) => ({
    empresa: vazioParaNulo(x.empresa),
    cargo: vazioParaNulo(x.cargo),
    atividades: vazioParaNulo(x.atividades),
    inicio: x.inicio || null,
    fim: x.fim || null,
  }));
  await marcarAtividade(p, candidatoId, agora, candidatos.porId(candidatoId));
}

async function marcarAtividade(p: Planilhas, candidatoId: string, agora: Date, c: { id: string; versao: number } | undefined) {
  if (!c) throw new ErroTalentos('Conta não encontrada.');
  await atualizar(p, Candidatos, c.id, c.versao, { ultima_atividade_em: agora.toISOString() }, autoriaDe(candidatoId, agora));
}

/** Insere o que é novo, atualiza o que mudou e encerra o que saiu da lista; só mexe em item do próprio candidato. */
async function reconciliar<E extends { id: string; versao: number; ativo: boolean }, D extends { id?: string }>(
  p: Planilhas,
  def: typeof Formacoes | typeof Experiencias,
  entidade: string,
  existentes: E[],
  enviados: D[],
  candidatoId: string,
  agora: Date,
  paraColunas: (d: D) => Record<string, string | null>,
) {
  const autoria = autoriaDe(candidatoId, agora);
  const porId = new Map(existentes.map((e) => [e.id, e]));
  const mantidos = new Set<string>();
  const tabela = def as never as Parameters<typeof inserir>[1];
  for (const d of enviados) {
    const colunas = paraColunas(d);
    if (!d.id) {
      const novo = await inserir(p, tabela, { candidato_id: candidatoId, ...colunas } as never, autoria);
      await auditar(p, candidatoId, 'inclusao', entidade, novo.id, Object.keys(colunas), agora);
      continue;
    }
    const e = porId.get(d.id);
    if (!e) throw new ErroTalentos('Um dos itens não foi encontrado. Recarregue a página e tente de novo.');
    mantidos.add(e.id);
    const r = await atualizar(p, tabela as never, e.id, e.versao, { ...colunas, ativo: true } as never, autoria);
    const mudou = (r as { colunasAlteradas: string[] }).colunasAlteradas;
    if (mudou.length) await auditar(p, candidatoId, 'alteracao', entidade, e.id, mudou, agora);
  }
  for (const e of existentes.filter((x) => x.ativo && !mantidos.has(x.id))) {
    await atualizar(p, tabela as never, e.id, e.versao, { ativo: false } as never, autoria);
    await auditar(p, candidatoId, 'encerramento', entidade, e.id, ['ativo'], agora);
  }
}

/** Abre o envio direto ao Drive do currículo pronto (PDF ou Word, até 5 MB). Só guarda; a leitura fica para a T4. */
export async function iniciarEnvioDoArquivo(sessao: unknown, arquivos: ArmazenamentoArquivos | null, a: { mime: string; tamanho: number; origem: string }) {
  const { candidatoId } = exigirCandidato(sessao as never);
  if (!arquivos) throw new ErroTalentos('O envio de arquivo ainda não está ativo nesta instituição.');
  const erros = conferirArquivo(a);
  if (erros.length) throw new ErroTalentos(erros.join(' '));
  // Nome na pasta do Drive sem dado pessoal: só um código curto.
  return arquivos.iniciarEnvio({ nome: `curriculo-${candidatoId.slice(0, 8)}-${Date.now().toString(36)}`, tipo: a.mime, tamanho: a.tamanho, origem: a.origem });
}

/** Registra o arquivo enviado: o anterior deixa de valer (o arquivo dele sai do Drive na anonimização). */
export async function registrarArquivoEnviado(p: Planilhas, sessao: unknown, arquivos: ArmazenamentoArquivos | null, e: { arquivoId: string; nomeOriginal: string }, agora = new Date()) {
  const { candidatoId } = exigirCandidato(sessao as never);
  if (!arquivos) throw new ErroTalentos('O envio de arquivo ainda não está ativo nesta instituição.');
  const f = await arquivos.conferir(e.arquivoId);
  if (!f) throw new ErroTalentos('O arquivo não chegou. Tente enviar de novo.');
  const tipo = tipoDoArquivo(f.tipo);
  const erros = conferirArquivo({ mime: f.tipo, tamanho: f.tamanho });
  if (!tipo || erros.length) throw new ErroTalentos(erros.join(' '));
  const autoria = autoriaDe(candidatoId, agora);
  const [existentes, candidatos] = await lerTabelas(p, [ArquivosCurriculo, Candidatos] as const);
  const [id, nome] = [candidatoId, e.nomeOriginal.trim().slice(0, 200) || 'currículo'];
  const novo = await inserir(p, ArquivosCurriculo, { candidato_id: id, drive_id: f.id, nome_original: nome, tipo, tamanho_bytes: f.tamanho, enviado_em: agora.toISOString() }, autoria);
  await auditar(p, candidatoId, 'inclusao', 'ArquivosCurriculo', novo.id, ['drive_id', 'nome_original', 'tipo', 'tamanho_bytes'], agora);
  for (const a of existentes.ativos().filter((x) => x.candidato_id === candidatoId && !x.apagado_em)) {
    await atualizar(p, ArquivosCurriculo, a.id, a.versao, { ativo: false }, autoria);
  }
  await marcarAtividade(p, candidatoId, agora, candidatos.porId(candidatoId));
}
