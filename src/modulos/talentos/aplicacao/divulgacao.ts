/**
 * Divulgação pública do Talentos (#380, ADR-051): título, missão, texto do processo seletivo e o carrossel.
 * Só quem tem `talentos.divulgacao.gerenciar` lê para editar e grava. A rota pública de imagem
 * (`lerImagemPublica`) não usa sessão: entrega só imagem ativa, de tipo conferido.
 * Nada é apagado: imagem retirada fica `ativo = FALSE` e libera a posição.
 */
import { ErroPermissao, type Autorizador } from '@/nucleo/acesso/autorizador';
import type { ArmazenamentoArquivos } from '@/nucleo/armazenamento/arquivos';
import { registrarAuditoria } from '@/nucleo/auditoria/auditoria';
import { atualizar, inserir, lerTabelas, type Dados } from '@/nucleo/dados/tabela';
import { Divulgacao, DivulgacaoImagens } from '../dados/tabelas';
import {
  confirmacaoAntiga,
  conferirImagem,
  eBeneficio,
  eDepoimento,
  eNumero,
  LIMITES_CONTEUDO,
  LIMITES_DIVULGACAO,
  lerLista,
  MIME_DA_IMAGEM,
  tipoDaImagem,
  umaLinha,
  type Beneficio,
  type Depoimento,
  type NumeroDeImpacto,
} from '../dominio/divulgacao';
import { ErroTalentos } from '../dominio/regras';

export const PERMISSAO_DIVULGACAO = 'talentos.divulgacao.gerenciar';

export interface Opcoes {
  agora?: Date;
}

const autoriaDe = (quem: Autorizador, agora: Date) => ({ email: quem.email, agora: () => agora });
const auditar = (p: Dados, quem: Autorizador, acao: 'inclusao' | 'alteracao' | 'encerramento', entidade: string, registroId: string, colunas: string[], agora: Date) =>
  registrarAuditoria(p, { usuario: quem.email, acao, entidade, registroId, detalhes: { colunas } }, agora);

function exigir(quem: Autorizador) {
  if (!quem.temPermissao(PERMISSAO_DIVULGACAO)) throw new ErroPermissao();
}

const vazioParaNulo = (s: string | null | undefined) => (s && s.trim() ? s.trim() : null);

export interface ImagemDaTela {
  id: string;
  versao: number;
  posicao: number;
  textoAlternativo: string;
  nome: string;
  /** Endereço público da imagem (nunca o código do Drive). */
  url: string;
}

export interface DepoimentoDaTela {
  nome: string;
  cargo: string;
  texto: string;
  confirmadoEm: string;
  confirmadoPor: string;
  /** Confirmação com mais de 6 meses: a tela avisa quem edita (a página pública não muda). */
  antigo: boolean;
}

export interface DivulgacaoDaTela {
  versao: number | null;
  depoimentos: DepoimentoDaTela[];
  numeros: NumeroDeImpacto[];
  beneficios: Beneficio[];
  titulo: string;
  missao: string;
  processoSeletivo: string;
  imagens: ImagemDaTela[];
}

export async function lerDivulgacaoParaEdicao(p: Dados, quem: Autorizador, opcoes: Opcoes = {}): Promise<DivulgacaoDaTela> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const [textos, imagens] = await lerTabelas(p, [Divulgacao, DivulgacaoImagens] as const);
  const t = textos.ativos()[0];
  return {
    versao: t?.versao ?? null,
    depoimentos: lerLista(t?.depoimentos, eDepoimento).map((d) => ({
      nome: d.nome,
      cargo: d.cargo,
      texto: d.texto,
      confirmadoEm: d.consentimento.em,
      confirmadoPor: d.consentimento.por,
      antigo: confirmacaoAntiga(d.consentimento.em, agora),
    })),
    numeros: lerLista(t?.numeros, eNumero),
    beneficios: lerLista(t?.beneficios, eBeneficio),
    titulo: t?.titulo ?? '',
    missao: t?.missao ?? '',
    processoSeletivo: t?.processo_seletivo ?? '',
    imagens: imagens
      .ativos()
      .sort((a, b) => Number(a.posicao) - Number(b.posicao))
      .map((i) => ({ id: i.id, versao: i.versao, posicao: Number(i.posicao), textoAlternativo: i.texto_alternativo, nome: i.nome_original ?? 'imagem', url: `/talentos-vagas/imagem/${i.id}` })),
  };
}

export async function salvarDivulgacao(
  p: Dados,
  quem: Autorizador,
  dados: { versao: number | null; titulo: string; missao: string; processoSeletivo: string },
  opcoes: Opcoes = {},
): Promise<void> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const campos = { titulo: vazioParaNulo(dados.titulo), missao: vazioParaNulo(dados.missao), processo_seletivo: vazioParaNulo(dados.processoSeletivo) };
  if ((campos.titulo?.length ?? 0) > LIMITES_DIVULGACAO.titulo) throw new ErroTalentos(`O título passa de ${LIMITES_DIVULGACAO.titulo} caracteres.`);
  if ((campos.missao?.length ?? 0) > LIMITES_DIVULGACAO.texto) throw new ErroTalentos(`A missão passa de ${LIMITES_DIVULGACAO.texto} caracteres.`);
  if ((campos.processo_seletivo?.length ?? 0) > LIMITES_DIVULGACAO.texto) throw new ErroTalentos(`O texto do processo seletivo passa de ${LIMITES_DIVULGACAO.texto} caracteres.`);
  const [textos] = await lerTabelas(p, [Divulgacao] as const);
  const atual = textos.ativos()[0];
  if (!atual) {
    const nova = await inserir(p, Divulgacao, campos, autoriaDe(quem, agora));
    await auditar(p, quem, 'inclusao', 'Divulgacao', nova.id, Object.keys(campos), agora);
    return;
  }
  // A versão lida na tela é conferida: duas pessoas editando ao mesmo tempo não se atropelam.
  const r = await atualizar(p, Divulgacao, atual.id, dados.versao ?? 0, campos, autoriaDe(quem, agora));
  if (r.colunasAlteradas.length) await auditar(p, quem, 'alteracao', 'Divulgacao', atual.id, r.colunasAlteradas, agora);
}

/** Grava uma coluna de lista na linha única da divulgação (cria a linha se ainda não existe). Audita só o nome da coluna. */
async function gravarLista(p: Dados, quem: Autorizador, coluna: 'depoimentos' | 'numeros' | 'beneficios', versao: number | null, lista: unknown[], agora: Date) {
  const valor = lista.length ? JSON.stringify(lista) : null;
  const [textos] = await lerTabelas(p, [Divulgacao] as const);
  const atual = textos.ativos()[0];
  if (!atual) {
    const nova = await inserir(p, Divulgacao, { [coluna]: valor }, autoriaDe(quem, agora));
    await auditar(p, quem, 'inclusao', 'Divulgacao', nova.id, [coluna], agora);
    return;
  }
  const r = await atualizar(p, Divulgacao, atual.id, versao ?? 0, { [coluna]: valor }, autoriaDe(quem, agora));
  if (r.colunasAlteradas.length) await auditar(p, quem, 'alteracao', 'Divulgacao', atual.id, r.colunasAlteradas, agora);
}

const TEXTOS = {
  depoimentos: { um: 'depoimento', mais: 'depoimentos', max: LIMITES_CONTEUDO.depoimentos },
  numeros: { um: 'número', mais: 'números', max: LIMITES_CONTEUDO.numeros },
  beneficios: { um: 'benefício', mais: 'benefícios', max: LIMITES_CONTEUDO.beneficios },
} as const;

function exigirTamanho(coluna: keyof typeof TEXTOS, itens: number) {
  if (itens > TEXTOS[coluna].max) throw new ErroTalentos(`Há no máximo ${TEXTOS[coluna].max} ${TEXTOS[coluna].mais}. Retire algum para salvar.`);
}

function limitar(valor: string, max: number, rotulo: string, posicao: number) {
  if (valor.length > max) throw new ErroTalentos(`${rotulo} ${posicao} passa de ${max} caracteres.`);
}

export interface DepoimentoDigitado { nome: string; cargo: string; texto: string; consentimento: boolean }

/**
 * Depoimentos (até 3). Grupo todo em branco é descartado; pela metade é recusado. Cada depoimento novo ou
 * alterado exige a marcação de consentimento e guarda data e quem confirmou; o que não mudou mantém o anterior.
 */
export async function salvarDepoimentos(p: Dados, quem: Autorizador, dados: { versao: number | null; itens: DepoimentoDigitado[] }, opcoes: Opcoes = {}): Promise<void> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const [textos] = await lerTabelas(p, [Divulgacao] as const);
  const anteriores = lerLista(textos.ativos()[0]?.depoimentos, eDepoimento);
  const lista: Depoimento[] = [];
  dados.itens.forEach((bruto, k) => {
    const [nome, cargo, texto] = [umaLinha(bruto.nome), umaLinha(bruto.cargo), umaLinha(bruto.texto)];
    if (!nome && !cargo && !texto) return;
    const n = k + 1;
    if (!nome || !cargo || !texto) throw new ErroTalentos(`Depoimento ${n}: preencha nome, cargo e depoimento, ou deixe os três em branco para retirá-lo.`);
    limitar(nome, LIMITES_CONTEUDO.nome, 'O nome do depoimento', n);
    limitar(cargo, LIMITES_CONTEUDO.cargo, 'O cargo do depoimento', n);
    limitar(texto, LIMITES_CONTEUDO.depoimento, 'O depoimento', n);
    const antes = anteriores.find((a) => a.nome === nome && a.cargo === cargo && a.texto === texto);
    if (bruto.consentimento) lista.push({ nome, cargo, texto, consentimento: { em: agora.toISOString(), por: quem.email } });
    else if (antes) lista.push({ nome, cargo, texto, consentimento: antes.consentimento });
    else throw new ErroTalentos(`Depoimento ${n}: marque que a pessoa concordou em ter o nome, o cargo e o texto publicados.`);
  });
  exigirTamanho('depoimentos', lista.length);
  await gravarLista(p, quem, 'depoimentos', dados.versao, lista, agora);
}

/** Números de impacto (até 4): valor e legenda, texto livre; o sistema não calcula nem formata. */
export async function salvarNumeros(p: Dados, quem: Autorizador, dados: { versao: number | null; itens: NumeroDeImpacto[] }, opcoes: Opcoes = {}): Promise<void> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const lista: NumeroDeImpacto[] = [];
  dados.itens.forEach((bruto, k) => {
    const [valor, legenda] = [umaLinha(bruto.valor), umaLinha(bruto.legenda)];
    if (!valor && !legenda) return;
    if (!valor || !legenda) throw new ErroTalentos(`Número ${k + 1}: preencha o número e o que ele significa, ou deixe os dois em branco para retirá-lo.`);
    limitar(valor, LIMITES_CONTEUDO.valor, 'O número', k + 1);
    limitar(legenda, LIMITES_CONTEUDO.legenda, 'A legenda do número', k + 1);
    lista.push({ valor, legenda });
  });
  exigirTamanho('numeros', lista.length);
  await gravarLista(p, quem, 'numeros', dados.versao, lista, agora);
}

/** Benefícios (até 6): um texto curto cada. */
export async function salvarBeneficios(p: Dados, quem: Autorizador, dados: { versao: number | null; itens: Beneficio[] }, opcoes: Opcoes = {}): Promise<void> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const lista: Beneficio[] = [];
  dados.itens.forEach((bruto, k) => {
    const texto = umaLinha(bruto.texto);
    if (!texto) return;
    limitar(texto, LIMITES_CONTEUDO.beneficio, 'O benefício', k + 1);
    lista.push({ texto });
  });
  exigirTamanho('beneficios', lista.length);
  await gravarLista(p, quem, 'beneficios', dados.versao, lista, agora);
}

/** Abre o envio direto ao Drive de uma imagem do carrossel (JPEG, PNG ou WebP, até 2 MB). */
export async function iniciarEnvioDeImagem(p: Dados, quem: Autorizador, arquivos: ArmazenamentoArquivos | null, a: { mime: string; tamanho: number; origem: string }) {
  exigir(quem);
  if (!arquivos) throw new ErroTalentos('O envio de arquivo ainda não está ativo nesta instituição.');
  const erros = conferirImagem(a);
  if (erros.length) throw new ErroTalentos(erros.join(' '));
  const [imagens] = await lerTabelas(p, [DivulgacaoImagens] as const);
  if (imagens.ativos().length >= LIMITES_DIVULGACAO.imagens) throw new ErroTalentos(`O carrossel tem no máximo ${LIMITES_DIVULGACAO.imagens} imagens. Retire uma para adicionar outra.`);
  return arquivos.iniciarEnvio({ nome: `divulgacao-talentos-${Date.now().toString(36)}`, tipo: a.mime, tamanho: a.tamanho, origem: a.origem });
}

/** Registra a imagem enviada, na última posição. O tipo e o tamanho são conferidos no servidor, sobre o arquivo guardado. */
export async function registrarImagem(
  p: Dados,
  quem: Autorizador,
  arquivos: ArmazenamentoArquivos | null,
  e: { arquivoId: string; nomeOriginal: string; textoAlternativo: string },
  opcoes: Opcoes = {},
): Promise<{ id: string }> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  if (!arquivos) throw new ErroTalentos('O envio de arquivo ainda não está ativo nesta instituição.');
  const alt = e.textoAlternativo.trim().replace(/\s+/g, ' ');
  if (!alt) throw new ErroTalentos('Descreva a imagem no texto alternativo (para quem não consegue vê-la).');
  if (alt.length > LIMITES_DIVULGACAO.textoAlternativo) throw new ErroTalentos(`O texto alternativo passa de ${LIMITES_DIVULGACAO.textoAlternativo} caracteres.`);
  const f = await arquivos.conferir(e.arquivoId);
  if (!f) throw new ErroTalentos('O arquivo não chegou. Tente enviar de novo.');
  const tipo = tipoDaImagem(f.tipo);
  const erros = conferirImagem({ mime: f.tipo, tamanho: f.tamanho });
  if (!tipo || erros.length) throw new ErroTalentos(erros.join(' '));
  const [imagens] = await lerTabelas(p, [DivulgacaoImagens] as const);
  const ativas = imagens.ativos();
  if (ativas.length >= LIMITES_DIVULGACAO.imagens) throw new ErroTalentos(`O carrossel tem no máximo ${LIMITES_DIVULGACAO.imagens} imagens. Retire uma para adicionar outra.`);
  const usadas = new Set(ativas.map((i) => Number(i.posicao)));
  const posicao = Array.from({ length: LIMITES_DIVULGACAO.imagens }, (_, i) => i + 1).find((n) => !usadas.has(n))!;
  const nome = e.nomeOriginal.trim().slice(0, 200) || 'imagem';
  const nova = await inserir(
    p,
    DivulgacaoImagens,
    { arquivo_id: f.id, nome_original: nome, tipo, tamanho: f.tamanho, texto_alternativo: alt, posicao, enviado_em: agora.toISOString() },
    autoriaDe(quem, agora),
  );
  await auditar(p, quem, 'inclusao', 'DivulgacaoImagens', nova.id, ['arquivo_id', 'nome_original', 'tipo', 'tamanho', 'texto_alternativo', 'posicao'], agora);
  return { id: nova.id };
}

export async function retirarImagem(p: Dados, quem: Autorizador, id: string, versao: number, opcoes: Opcoes = {}): Promise<void> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const [imagens] = await lerTabelas(p, [DivulgacaoImagens] as const);
  const i = imagens.porId(id);
  if (!i || !i.ativo) throw new ErroTalentos('Imagem não encontrada.');
  await atualizar(p, DivulgacaoImagens, id, versao, { ativo: false }, autoriaDe(quem, agora));
  await auditar(p, quem, 'encerramento', 'DivulgacaoImagens', id, ['ativo'], agora);
}

/** Troca a imagem de lugar com a vizinha (para cima ou para baixo). Regrava as duas posições com as versões lidas. */
export async function moverImagem(p: Dados, quem: Autorizador, id: string, versao: number, sentido: 'subir' | 'descer', opcoes: Opcoes = {}): Promise<void> {
  exigir(quem);
  const agora = opcoes.agora ?? new Date();
  const [imagens] = await lerTabelas(p, [DivulgacaoImagens] as const);
  const lista = imagens.ativos().sort((a, b) => Number(a.posicao) - Number(b.posicao));
  const k = lista.findIndex((i) => i.id === id);
  if (k < 0) throw new ErroTalentos('Imagem não encontrada.');
  const vizinha = lista[sentido === 'subir' ? k - 1 : k + 1];
  if (!vizinha) return;
  const a = lista[k];
  const [pa, pv] = [Number(a.posicao), Number(vizinha.posicao)];
  // A posição ativa é única: a imagem passa pela posição 0 (temporária) para a troca não colidir.
  const r1 = await atualizar(p, DivulgacaoImagens, a.id, versao, { posicao: 0 }, autoriaDe(quem, agora));
  await atualizar(p, DivulgacaoImagens, vizinha.id, vizinha.versao, { posicao: pa }, autoriaDe(quem, agora));
  await atualizar(p, DivulgacaoImagens, a.id, r1.registro.versao, { posicao: pv }, autoriaDe(quem, agora));
  await auditar(p, quem, 'alteracao', 'DivulgacaoImagens', a.id, ['posicao'], agora);
  await auditar(p, quem, 'alteracao', 'DivulgacaoImagens', vizinha.id, ['posicao'], agora);
}

/** Rota pública (ADR-051): só imagem ativa, com o tipo conferido. Id desconhecido ou retirado: `null` ("não encontrada"). */
export async function lerImagemPublica(p: Dados, arquivos: ArmazenamentoArquivos | null, id: string): Promise<{ dados: Uint8Array; tipo: string } | null> {
  if (!arquivos || !/^[\w-]{1,80}$/.test(id)) return null;
  const [imagens] = await lerTabelas(p, [DivulgacaoImagens] as const);
  const i = imagens.porId(id);
  if (!i || !i.ativo || !(i.tipo in MIME_DA_IMAGEM)) return null;
  const mime = MIME_DA_IMAGEM[i.tipo as keyof typeof MIME_DA_IMAGEM];
  const f = await arquivos.conferir(i.arquivo_id);
  if (!f || f.tipo !== mime) return null;
  const t = await arquivos.ler(i.arquivo_id, { inicio: 0, fim: f.tamanho - 1 });
  return { dados: t.dados, tipo: mime };
}

export const TITULO_PADRAO = 'Venha trabalhar com a gente';
export const PROCESSO_PADRAO = 'Você preenche o currículo, responde um questionário curto e acompanha cada etapa pelo Elo.';
/** Frases fixas no código (decisão da especificação): sem nome de instituição. */
export const FRASES_AFIRMATIVAS = [
  'Você pode se candidatar, mesmo sem vaga aberta: o banco de talentos guarda o seu currículo.',
  'O processo seletivo é transparente: você acompanha cada etapa em Minhas candidaturas.',
  'Seus dados ficam guardados com cuidado e só a equipe de seleção os vê.',
] as const;

export interface DivulgacaoPublica {
  titulo: string;
  missao: string | null;
  processoSeletivo: string;
  imagens: { id: string; url: string; textoAlternativo: string }[];
  /** Só o que se publica: nunca o consentimento nem o restante da linha. */
  depoimentos: { nome: string; cargo: string; texto: string }[];
  numeros: NumeroDeImpacto[];
  beneficios: string[];
}

/** Página pública (sem sessão): só texto da divulgação e imagens ativas. Nenhuma tabela de candidato é lida. */
export async function lerDivulgacaoPublica(p: Dados): Promise<DivulgacaoPublica> {
  const [textos, imagens] = await lerTabelas(p, [Divulgacao, DivulgacaoImagens] as const);
  const t = textos.ativos()[0];
  return {
    titulo: t?.titulo?.trim() || TITULO_PADRAO,
    missao: t?.missao?.trim() || null,
    processoSeletivo: t?.processo_seletivo?.trim() || PROCESSO_PADRAO,
    depoimentos: lerLista(t?.depoimentos, eDepoimento).map(({ nome, cargo, texto }) => ({ nome, cargo, texto })),
    numeros: lerLista(t?.numeros, eNumero).map(({ valor, legenda }) => ({ valor, legenda })),
    beneficios: lerLista(t?.beneficios, eBeneficio).map((b) => b.texto),
    imagens: imagens
      .ativos()
      .sort((a, b) => Number(a.posicao) - Number(b.posicao))
      .map((i) => ({ id: i.id, url: `/talentos-vagas/imagem/${i.id}`, textoAlternativo: i.texto_alternativo })),
  };
}

/** Até 3 vagas abertas do tipo `vaga` (banco de talentos não entra), as mais recentes; descrição cortada em 140 caracteres. */
export async function vagasEmDestaque(p: Dados): Promise<{ id: string; titulo: string; cargo: string; resumo: string }[]> {
  const { vagasAbertas } = await import('./candidatura');
  return (await vagasAbertas(p))
    .filter((v) => v.tipo === 'vaga')
    .slice(0, 3)
    .map((v) => ({ id: v.id, titulo: v.titulo, cargo: v.cargo, resumo: v.descricao.length > 140 ? `${v.descricao.slice(0, 139).trimEnd()}…` : v.descricao }));
}
