/**
 * Importação de pessoas por planilha (#350, ADR-047), em dois passos:
 * 1. `analisarPessoas`: lê o arquivo pelo DE-PARA escolhido e devolve o relatório e a proposta. Não grava nada.
 * 2. `importarPessoas`: a proposta volta do navegador e o servidor refaz tudo (permissão, conferência e
 *    duplicidade contra o cadastro de agora) e grava pessoa a pessoa pelo mesmo caminho do cadastro individual.
 * Só dados básicos: papel padrão `atendido`, sem vínculo. Nunca altera nem encerra quem já existe, e o
 * relatório nunca diz quem é a pessoa que já existe.
 */
import { z } from 'zod';
import { ErroValidacao } from '@/nucleo/acesso/gestao';
import { ErroPermissao, type Autorizador } from '@/nucleo/acesso/autorizador';
import { lerTabelas, type Planilhas } from '@/nucleo/armazenamento/tabela';
import { Pessoas } from '@/nucleo/estrutura/tabelas';
import {
  linhasDeDados,
  mapeamentoSugerido,
  resumirAbas,
  sugerirColunas,
  type AbaImportada,
  type AbaResumida,
  type CampoDePara,
  type CelulaImportada,
  type MapeamentoPlanilha,
} from '@/nucleo/importacao/planilha';
import {
  acharDuplicidade,
  cadastrarPessoa,
  chaveNome,
  conferirDadosDaPessoa,
  ErroDuplicidade,
  podeCadastrarPessoa,
  type DadosDaPessoa,
} from './gravacao';

export const MAXIMO_PESSOAS = 500;

export type CampoPessoa = keyof DadosDaPessoa;

export const CAMPOS_PESSOA: (CampoDePara<CampoPessoa> & { dica?: string })[] = [
  { chave: 'nome', rotulo: 'Nome completo', obrigatorio: true, sinonimos: ['nome', 'nome completo', 'pessoa', 'atendido', 'aluno', 'usuario'] },
  { chave: 'cpf', rotulo: 'CPF', sinonimos: ['cpf', 'cpf mf', 'documento'] },
  { chave: 'nis', rotulo: 'NIS', sinonimos: ['nis', 'pis', 'nis pis', 'numero social'] },
  { chave: 'email', rotulo: 'E-mail', sinonimos: ['e mail', 'email', 'correio eletronico'] },
  { chave: 'telefone', rotulo: 'Telefone', sinonimos: ['telefone', 'celular', 'fone', 'contato'] },
  { chave: 'cidade', rotulo: 'Cidade', sinonimos: ['cidade', 'municipio'] },
  { chave: 'bairro', rotulo: 'Bairro', sinonimos: ['bairro'] },
  { chave: 'uf', rotulo: 'UF', sinonimos: ['uf', 'estado'] },
  { chave: 'cep', rotulo: 'CEP', sinonimos: ['cep'] },
  { chave: 'dataNascimento', rotulo: 'Data de nascimento', dica: 'Ajuda a achar quem já está no cadastro.', sinonimos: ['nascimento', 'data de nascimento', 'data nasc', 'data nascimento', 'dt nascimento'] },
  { chave: 'nomeSocial', rotulo: 'Nome social', sinonimos: ['nome social', 'apelido'] },
];

export type MapeamentoPessoas = MapeamentoPlanilha<CampoPessoa>;

const esquemaMapeamento = z.object({
  aba: z.string(),
  cabecalho: z.number().int().min(1).max(1000),
  colunas: z.record(z.string(), z.number().int().min(0).max(500)),
});

/** Confere o formato do DE-PARA que veio da tela. */
export function lerMapeamentoPessoas(bruto: unknown): MapeamentoPessoas {
  const r = esquemaMapeamento.safeParse(bruto);
  const campos = new Set<string>(CAMPOS_PESSOA.map((c) => c.chave));
  if (!r.success || Object.keys(r.data.colunas).some((k) => !campos.has(k))) {
    throw new ErroValidacao('O DE-PARA das colunas veio incompleto. Confira as escolhas e tente de novo.');
  }
  return r.data as MapeamentoPessoas;
}

function exigirPoderImportar(quem: Autorizador) {
  if (!podeCadastrarPessoa(quem)) throw new ErroPermissao();
}

// ---------------------------------------------------------------------------
// Passo 1 · descrever o arquivo
// ---------------------------------------------------------------------------

export function descreverArquivoDePessoas(quem: Autorizador, abas: AbaImportada[]): { abas: AbaResumida[]; sugestao: MapeamentoPessoas | null } {
  exigirPoderImportar(quem);
  if (abas.length === 0) throw new ErroValidacao('O arquivo não tem abas.');
  return { abas: resumirAbas(abas, CAMPOS_PESSOA), sugestao: mapeamentoSugerido(abas, CAMPOS_PESSOA) };
}

/** Sugestão de colunas para uma aba e linha de cabeçalho (quando a pessoa troca uma delas). */
export function sugerirColunasDePessoas(cabecalho: CelulaImportada[]) {
  return sugerirColunas(cabecalho, CAMPOS_PESSOA);
}

// ---------------------------------------------------------------------------
// Células do Excel
// ---------------------------------------------------------------------------

const dataIso = (v: CelulaImportada): string | null => {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? 'invalida' : v.toISOString().slice(0, 10);
  const t = String(v ?? '').trim();
  if (!t) return null;
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  if (br) return `${br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  return 'invalida';
};

/** Número digitado como número perde os zeros da frente: completa quando a célula é número. */
function digitosComZeros(v: CelulaImportada, tamanho: number): string | null {
  if (typeof v === 'number' && Number.isFinite(v)) return String(Math.trunc(v)).padStart(tamanho, '0');
  const t = String(v ?? '').trim();
  return t || null;
}

function textoSimples(v: CelulaImportada): string | null {
  if (v instanceof Date) return null;
  const t = typeof v === 'number' ? String(v) : String(v ?? '').trim();
  return t || null;
}

function dadosDaLinha(celulas: CelulaImportada[], colunas: MapeamentoPessoas['colunas']): DadosDaPessoa {
  const c = (campo: CampoPessoa) => (colunas[campo] === undefined ? undefined : celulas[colunas[campo]!]);
  const d: DadosDaPessoa = { nome: textoSimples(c('nome')) ?? '' };
  const nascimento = dataIso(c('dataNascimento'));
  if (nascimento) d.dataNascimento = nascimento === 'invalida' ? 'invalida' : nascimento;
  const poe = (campo: Exclude<CampoPessoa, 'nome' | 'dataNascimento'>, valor: string | null | undefined) => {
    if (valor) d[campo] = valor;
  };
  poe('cpf', digitosComZeros(c('cpf'), 11));
  poe('nis', digitosComZeros(c('nis'), 11));
  poe('cep', digitosComZeros(c('cep'), 8));
  poe('email', textoSimples(c('email')));
  poe('telefone', textoSimples(c('telefone')));
  poe('cidade', textoSimples(c('cidade')));
  poe('bairro', textoSimples(c('bairro')));
  poe('uf', textoSimples(c('uf')));
  poe('nomeSocial', textoSimples(c('nomeSocial')));
  return d;
}

/** Qual campo a mensagem de erro da conferência aponta (para dizer a coluna no relatório). */
function campoDoErro(mensagem: string): string {
  if (/nome/i.test(mensagem) && !/nascimento/i.test(mensagem)) return 'Nome completo';
  if (/CPF/.test(mensagem)) return 'CPF';
  if (/NIS/.test(mensagem)) return 'NIS';
  if (/E-mail/i.test(mensagem)) return 'E-mail';
  if (/nascimento/i.test(mensagem)) return 'Data de nascimento';
  if (/UF/.test(mensagem)) return 'UF';
  return '';
}

// ---------------------------------------------------------------------------
// Passo 2 · analisar (não grava)
// ---------------------------------------------------------------------------

export type SituacaoDaLinha = 'entra' | 'ja_cadastrada' | 'repetida' | 'mesma_pessoa' | 'problema';

export interface LinhaDoRelatorio {
  /** Número da linha na planilha. */
  linha: number;
  nome: string;
  /** `***.456.789-**`; vazio quando a linha não tem CPF. */
  cpf: string;
  situacao: SituacaoDaLinha;
  /** O que fazer / o motivo. */
  oQueFazer: string;
}

const esquemaDados = z.object({
  nome: z.string().max(200),
  nomeSocial: z.string().max(200).nullable().optional(),
  dataNascimento: z.string().max(20).nullable().optional(),
  cpf: z.string().max(30).nullable().optional(),
  nis: z.string().max(30).nullable().optional(),
  email: z.string().max(200).nullable().optional(),
  telefone: z.string().max(60).nullable().optional(),
  cidade: z.string().max(120).nullable().optional(),
  uf: z.string().max(10).nullable().optional(),
  bairro: z.string().max(120).nullable().optional(),
  cep: z.string().max(20).nullable().optional(),
});

const esquemaProposta = z.object({
  linhas: z
    .array(
      z.object({
        linha: z.number().int().min(1),
        dados: esquemaDados,
        /** A análise achou nome e nascimento iguais: só entra se a pessoa marcou "É outra pessoa". */
        avisoNome: z.boolean(),
      }),
    )
    .max(MAXIMO_PESSOAS, `Mais de ${MAXIMO_PESSOAS} pessoas.`),
  /** Linhas (da planilha) marcadas "É outra pessoa, cadastrar". */
  outraPessoa: z.array(z.number().int()).max(MAXIMO_PESSOAS).default([]),
});

export type PropostaDePessoas = z.infer<typeof esquemaProposta>;

export interface AnaliseDePessoas {
  resumo: { entram: number; jaCadastradas: number; mesmaPessoa: number; problemas: number };
  linhas: LinhaDoRelatorio[];
  proposta: PropostaDePessoas;
}

export const mascararCpf = (cpf: string | null | undefined) => {
  const d = String(cpf ?? '').replace(/\D/g, '');
  return d.length === 11 ? `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**` : d ? '***' : '';
};

const ERRO_MUITAS = `O arquivo tem mais de ${MAXIMO_PESSOAS} pessoas. Divida em partes e importe uma de cada vez.`;

export async function analisarPessoas(
  p: Planilhas,
  quem: Autorizador,
  abas: AbaImportada[],
  mapeamento: MapeamentoPessoas,
  agora = new Date(),
): Promise<AnaliseDePessoas> {
  exigirPoderImportar(quem);
  const aba = abas.find((a) => a.nome === mapeamento.aba);
  if (!aba) throw new ErroValidacao('A aba escolhida não está no arquivo. Envie o arquivo de novo.');
  if (mapeamento.colunas.nome === undefined) throw new ErroValidacao('Escolha a coluna do nome.');
  const usadas = Object.values(mapeamento.colunas);
  if (new Set(usadas).size !== usadas.length) throw new ErroValidacao('Cada coluna só pode valer para um campo. Confira as escolhas.');
  const dadosLinhas = linhasDeDados(aba, mapeamento.cabecalho);
  if (dadosLinhas.length === 0) {
    throw new ErroValidacao('Não achamos nenhuma pessoa abaixo do cabeçalho. Confira a aba e a linha do cabeçalho.');
  }
  if (dadosLinhas.length > MAXIMO_PESSOAS) throw new ErroValidacao(ERRO_MUITAS);

  const hoje = agora.toISOString().slice(0, 10);
  const [pessoas] = await lerTabelas(p, [Pessoas] as const);
  const ativas = pessoas.ativos();
  const noArquivo: { cpf: Set<string>; nome: Set<string> } = { cpf: new Set(), nome: new Set() };
  const linhas: LinhaDoRelatorio[] = [];
  const proposta: PropostaDePessoas = { linhas: [], outraPessoa: [] };

  for (const { linha, celulas } of dadosLinhas) {
    const bruto = dadosDaLinha(celulas, mapeamento.colunas);
    const base = { linha, nome: bruto.nome, cpf: mascararCpf(bruto.cpf) };
    let campos: Record<string, string | null>;
    try {
      campos = conferirDadosDaPessoa(bruto, hoje);
    } catch (erro) {
      if (!(erro instanceof ErroValidacao)) throw erro;
      const campo = campoDoErro(erro.message);
      linhas.push({ ...base, situacao: 'problema', oQueFazer: campo ? `${campo}: ${erro.message}` : erro.message });
      continue;
    }
    const normalizados: DadosDaPessoa = {
      nome: campos.nome!,
      nomeSocial: campos.nome_social,
      dataNascimento: campos.data_nascimento,
      cpf: campos.cpf,
      nis: campos.nis,
      email: campos.email,
      telefone: campos.telefone,
      cidade: campos.cidade,
      uf: campos.uf,
      bairro: campos.bairro,
      cep: campos.cep,
    };
    const chaveNomeNasc = campos.data_nascimento ? `${chaveNome(campos.nome!)}|${campos.data_nascimento}` : null;
    const achado = acharDuplicidade(ativas, campos);
    if (achado?.tipo === 'cpf') {
      linhas.push({ ...base, situacao: 'ja_cadastrada', oQueFazer: 'Já está no cadastro da instituição. Para vincular a um serviço, abra a pessoa na lista.' });
      continue;
    }
    if (campos.cpf && noArquivo.cpf.has(campos.cpf)) {
      linhas.push({ ...base, situacao: 'repetida', oQueFazer: 'O mesmo CPF aparece antes neste arquivo. Esta linha foi ignorada.' });
      continue;
    }
    if (achado?.tipo === 'nome' || (chaveNomeNasc && noArquivo.nome.has(chaveNomeNasc))) {
      linhas.push({ ...base, situacao: 'mesma_pessoa', oQueFazer: 'Mesmo nome e data de nascimento de alguém já cadastrado. Se for outra pessoa, marque para cadastrar.' });
      proposta.linhas.push({ linha, dados: normalizados, avisoNome: true });
      continue;
    }
    if (campos.cpf) noArquivo.cpf.add(campos.cpf);
    if (chaveNomeNasc) noArquivo.nome.add(chaveNomeNasc);
    linhas.push({ ...base, situacao: 'entra', oQueFazer: 'Será cadastrada.' });
    proposta.linhas.push({ linha, dados: normalizados, avisoNome: false });
  }

  const conta = (s: SituacaoDaLinha) => linhas.filter((l) => l.situacao === s).length;
  return {
    resumo: {
      entram: conta('entra'),
      jaCadastradas: conta('ja_cadastrada') + conta('repetida'),
      mesmaPessoa: conta('mesma_pessoa'),
      problemas: conta('problema'),
    },
    linhas,
    proposta,
  };
}

// ---------------------------------------------------------------------------
// Passo 3 · gravar (refaz tudo)
// ---------------------------------------------------------------------------

export interface ResultadoDaImportacao {
  cadastradas: number;
  deFora: { linha: number; motivo: string }[];
}

export async function importarPessoas(p: Planilhas, quem: Autorizador, bruta: unknown, agora = new Date()): Promise<ResultadoDaImportacao> {
  exigirPoderImportar(quem);
  const lida = esquemaProposta.safeParse(bruta);
  if (!lida.success) {
    const excesso = lida.error.issues.some((i) => i.code === 'too_big');
    throw new ErroValidacao(excesso ? ERRO_MUITAS : 'A importação veio incompleta. Envie o arquivo de novo.');
  }
  const marcadas = new Set(lida.data.outraPessoa);
  const resultado: ResultadoDaImportacao = { cadastradas: 0, deFora: [] };
  const vistas = new Set<number>();
  for (const { linha, dados, avisoNome } of lida.data.linhas) {
    if (vistas.has(linha)) continue;
    vistas.add(linha);
    if (avisoNome && !marcadas.has(linha)) {
      resultado.deFora.push({ linha, motivo: 'Pode ser a mesma pessoa e não foi marcada como outra pessoa.' });
      continue;
    }
    try {
      await cadastrarPessoa(p, quem, { ...dados, confirmarOutraPessoa: avisoNome }, agora);
      resultado.cadastradas++;
    } catch (erro) {
      if (erro instanceof ErroPermissao) throw erro;
      if (erro instanceof ErroDuplicidade) {
        resultado.deFora.push({ linha, motivo: erro.tipo === 'cpf' ? 'Já está no cadastro.' : 'Pode ser a mesma pessoa.' });
      } else if (erro instanceof ErroValidacao) {
        resultado.deFora.push({ linha, motivo: erro.message });
      } else {
        resultado.deFora.push({ linha, motivo: 'Erro inesperado ao gravar esta pessoa.' });
      }
    }
  }
  return resultado;
}
