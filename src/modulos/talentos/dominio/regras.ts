/** Regras puras do Talentos (T1): valores aceitos, limites e conferência dos campos. Sem acesso a dados. */

export class ErroTalentos extends Error {}

/** A sessão não é de candidato (ou é de outra instituição): nenhum caso de uso do candidato roda (ADR-041). */
export class ErroAcessoCandidato extends ErroTalentos {
  constructor() {
    super('Entre na sua conta de candidato para continuar.');
  }
}

export const NIVEIS = ['fundamental', 'medio', 'tecnico', 'graduacao', 'pos_graduacao'] as const;
export const SITUACOES_FORMACAO = ['concluido', 'cursando', 'interrompido'] as const;
export const TIPOS_DE_TOKEN = ['confirmacao_email', 'redefinir_senha'] as const;
export const TIPOS_DE_ARQUIVO = ['pdf', 'doc', 'docx'] as const;

export const ROTULO_NIVEL: Record<(typeof NIVEIS)[number], string> = {
  fundamental: 'Ensino fundamental',
  medio: 'Ensino médio',
  tecnico: 'Curso técnico',
  graduacao: 'Graduação',
  pos_graduacao: 'Pós-graduação',
};
export const ROTULO_SITUACAO: Record<(typeof SITUACOES_FORMACAO)[number], string> = {
  concluido: 'Concluído',
  cursando: 'Cursando',
  interrompido: 'Interrompido',
};

export const LIMITES = {
  senhaMinima: 8,
  senhaMaxima: 128,
  arquivoBytes: 5 * 1024 * 1024,
  confirmacaoHoras: 48,
  redefinicaoHoras: 2,
  /** Retenção de candidato sem atividade (decisão 7 da Diretoria). */
  mesesSemAtividade: 24,
  itensPorLista: 30,
} as const;

/** Tipos de arquivo aceitos no currículo pronto: PDF e Word. */
export const MIME_DO_ARQUIVO: Record<(typeof TIPOS_DE_ARQUIVO)[number], string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

export function tipoDoArquivo(mime: string): (typeof TIPOS_DE_ARQUIVO)[number] | null {
  return TIPOS_DE_ARQUIVO.find((t) => MIME_DO_ARQUIVO[t] === mime) ?? null;
}

export const mb = (bytes: number) => `${Math.round(bytes / (1024 * 1024))} MB`;

export function conferirArquivo(a: { mime: string; tamanho: number }): string[] {
  const erros: string[] = [];
  if (!tipoDoArquivo(a.mime)) erros.push('Envie um arquivo PDF ou Word (.doc ou .docx).');
  if (a.tamanho <= 0) erros.push('O arquivo está vazio.');
  if (a.tamanho > LIMITES.arquivoBytes) erros.push(`O arquivo passa de ${mb(LIMITES.arquivoBytes)}.`);
  return erros;
}

/** E-mail sempre guardado em minúsculas e sem espaços nas pontas. */
export const normalizarEmail = (e: string) => e.trim().toLowerCase();

const FORMATO_EMAIL = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/;
export const emailConfere = (e: string) => e.length <= 254 && FORMATO_EMAIL.test(e);

export function conferirSenha(senha: string): string | null {
  if (senha.length < LIMITES.senhaMinima) return `A senha precisa ter pelo menos ${LIMITES.senhaMinima} caracteres.`;
  if (senha.length > LIMITES.senhaMaxima) return `A senha pode ter no máximo ${LIMITES.senhaMaxima} caracteres.`;
  return null;
}

const DATA = /^\d{4}-\d{2}-\d{2}$/;
export function dataConfere(d: string | null | undefined): boolean {
  if (!d) return true;
  if (!DATA.test(d)) return false;
  return !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && new Date(`${d}T00:00:00Z`).toISOString().startsWith(d);
}

export interface FormacaoEntrada {
  id?: string;
  curso: string;
  instituicao_ensino: string;
  nivel: (typeof NIVEIS)[number];
  situacao: (typeof SITUACOES_FORMACAO)[number];
  inicio: string | null;
  fim: string | null;
}
export interface ExperienciaEntrada {
  id?: string;
  empresa: string;
  cargo: string;
  atividades: string;
  inicio: string | null;
  fim: string | null;
}

function periodoConfere(inicio: string | null, fim: string | null, onde: string): string | null {
  if (!dataConfere(inicio) || !dataConfere(fim)) return `${onde}: use datas válidas.`;
  if (inicio && fim && fim < inicio) return `${onde}: o fim não pode ser antes do início.`;
  return null;
}

/** Devolve a lista de problemas encontrados no currículo (vazia = pode gravar). */
export function conferirCurriculo(c: { formacoes: FormacaoEntrada[]; experiencias: ExperienciaEntrada[] }): string[] {
  const erros: string[] = [];
  if (c.formacoes.length > LIMITES.itensPorLista) erros.push(`Informe no máximo ${LIMITES.itensPorLista} formações.`);
  if (c.experiencias.length > LIMITES.itensPorLista) erros.push(`Informe no máximo ${LIMITES.itensPorLista} experiências.`);
  c.formacoes.forEach((f, i) => {
    if (!f.curso.trim()) erros.push(`Formação ${i + 1}: informe o curso.`);
    if (!(NIVEIS as readonly string[]).includes(f.nivel)) erros.push(`Formação ${i + 1}: escolha o nível.`);
    if (!(SITUACOES_FORMACAO as readonly string[]).includes(f.situacao)) erros.push(`Formação ${i + 1}: escolha a situação.`);
    const p = periodoConfere(f.inicio, f.fim, `Formação ${i + 1}`);
    if (p) erros.push(p);
  });
  c.experiencias.forEach((x, i) => {
    if (!x.empresa.trim()) erros.push(`Experiência ${i + 1}: informe a empresa ou o local.`);
    if (!x.cargo.trim()) erros.push(`Experiência ${i + 1}: informe o cargo.`);
    const p = periodoConfere(x.inicio, x.fim, `Experiência ${i + 1}`);
    if (p) erros.push(p);
  });
  return erros;
}

// ---------------------------------------------------------------- T3: vagas, etapas e candidaturas

/** Catálogo-base de etapas (decisão 6 da Diretoria). O RH também pode usar nome livre. */
export const CATALOGO_DE_ETAPAS = ['Triagem de currículo', 'Testes', 'Dinâmica em grupo', 'Entrevista com RH', 'Entrevista com o gestor', 'Proposta/admissão'] as const;
/** Etapa fixa de toda vaga, sempre a primeira e fora do modelo (regra 17). */
export const ETAPA_QUESTIONARIO = { ordem: 0, nome: 'Questionário' } as const;
export const MAXIMO_DE_ETAPAS = 6;

export const TIPOS_DE_VAGA = ['vaga', 'banco_talentos'] as const;
export const SITUACOES_DA_VAGA = ['aberta', 'encerrada'] as const;
export const SITUACOES_DA_CANDIDATURA = ['em_andamento', 'aprovado', 'reprovado', 'desistiu'] as const;
export type SituacaoDaCandidatura = (typeof SITUACOES_DA_CANDIDATURA)[number];

export const ROTULO_SITUACAO_CANDIDATURA: Record<SituacaoDaCandidatura, string> = {
  em_andamento: 'Em andamento',
  aprovado: 'Aprovado',
  reprovado: 'Não seguiu no processo',
  desistiu: 'Encerrada',
};
export const MOTIVO_VAGA_ENCERRADA = 'Vaga encerrada';
