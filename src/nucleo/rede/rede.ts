/**
 * Rede de instituições do Elo (ADR-012, entrega R2): cadastro, situação e
 * conferência técnica das instituições, feitos pela Administração da rede.
 *
 * Regras:
 * - Só quem administra a rede altera o cadastro (permissão "rede.instituicoes.gerenciar").
 * - Código e domínio de cada instituição são únicos na rede (o endereço de acesso é um só, ADR-052).
 * - Nada é apagado: instituição que sai fica "suspensa"; administrador que sai fica inativo.
 * - Toda alteração registra auditoria (colunas, nunca valores).
 * - A conferência só lê a configuração de perfis e permissões; nunca pessoas,
 *   folha ou orçamento de uma instituição.
 */
import { z } from 'zod';
import { Autorizador, ErroPermissao } from '@/nucleo/acesso/autorizador';
import { ErroArmazenamento } from '@/nucleo/armazenamento/armazenamento';
import { atualizar, inserir, lerTabela, lerTabelas, type Dados } from '@/nucleo/dados/tabela';
import { idDaPasta, type ArmazenamentoPastas } from '@/nucleo/armazenamento/pastas';
import { registrarAuditoria } from '@/nucleo/auditoria/auditoria';
import type { Instituicao } from '@/nucleo/config';
import { UNIDADES_PADRAO } from '@/nucleo/estrutura/dados-iniciais';
import { conferirEstrutura, prepararEstrutura, type EstruturaDosModulos, type ResultadoPreparacao } from '@/nucleo/estrutura/preparar';
import { emailDoDominio, ErroEmail, type EnviadorDeEmail } from '@/nucleo/email/email';
import { RegistrosAuditoria } from '@/nucleo/estrutura/tabelas';
import { appsLiberados, COMPLEMENTOS, type Complemento } from './planos';
import { contagemDeAcessos, sincronizarAdministradoresIniciais } from './acessos';
import { Acessos, AdministradoresRede, Assinaturas, Instituicoes, Pagamentos, SITUACOES_INSTITUICAO, type RegInstituicao } from './tabelas';

export class ErroRede extends Error {}

export const PERMISSAO_REDE = 'rede.instituicoes.gerenciar';
export const PERMISSAO_ASSINATURAS = 'rede.assinaturas.gerenciar';
const PERFIL_REDE = 'administrador_rede';

/** Tabelas do banco da Operadora (a auditoria da rede fica no mesmo banco). */
export const TABELAS_DA_REDE = [Instituicoes, AdministradoresRede, Assinaturas, Pagamentos, Acessos, RegistrosAuditoria] as const;

/**
 * Quem administra a rede: os administradores ativos do banco e os iniciais
 * da configuração da Operadora. Usa o mesmo Autorizador das instituições.
 */
export async function autorizadorDaRede(p: Dados, email: string, iniciais: readonly string[]): Promise<Autorizador> {
  const admins = (await lerTabela(p, AdministradoresRede)).ativos().map((a) => a.email.toLowerCase());
  const e = email.toLowerCase();
  const eh = admins.includes(e) || iniciais.map((x) => x.toLowerCase()).includes(e);
  const hoje = '2000-01-01';
  const controle = {
    id: 'rede',
    versao: 1,
    ativo: true,
    criado_em: hoje,
    criado_por: 'rede',
    atualizado_em: hoje,
    atualizado_por: 'rede',
  };
  return new Autorizador(e, {
    usuarios: eh ? [{ ...controle, email: e, nome: e, pessoa_id: null } as never] : [],
    atribuicoes: eh
      ? [
          {
            ...controle,
            usuario_email: e,
            perfil: PERFIL_REDE,
            escopo_tipo: 'global',
            escopo: null,
            inicio: null,
            fim: null,
          } as never,
        ]
      : [],
    perfilPermissoes: [PERMISSAO_REDE, PERMISSAO_ASSINATURAS].map((permissao) => ({ ...controle, perfil: PERFIL_REDE, permissao }) as never),
    servicos: [],
  });
}

export const exigir = (quem: Autorizador) => {
  if (!quem.temPermissao(PERMISSAO_REDE)) throw new ErroPermissao('Só a Administração da rede pode fazer isso.');
};

// ---------------------------------------------------------------------------
// Conversão entre o registro da planilha e a instituição usada pelo Elo
// ---------------------------------------------------------------------------

const lista = (t: string | null) =>
  (t ?? '')
    .split(/[,\n;]/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);

function lerUnidades(t: string | null): { codigo: string; nome: string }[] {
  return (t ?? '')
    .split(/[;\n]/)
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const [codigo, ...resto] = x.split('=');
      return {
        codigo: codigo.trim().toLowerCase(),
        nome: resto.join('=').trim(),
      };
    })
    .filter((u) => u.codigo && u.nome);
}

export function instituicaoDoRegistro(r: RegInstituicao): Instituicao {
  let planilhas: Record<string, string> = {};
  try {
    const v = JSON.parse(r.planilhas) as unknown;
    if (v && typeof v === 'object') planilhas = Object.fromEntries(Object.entries(v).filter(([, id]) => typeof id === 'string')) as Record<string, string>;
  } catch {
    // Planilhas ilegíveis: a conferência aponta o problema.
  }
  const unidades = lerUnidades(r.unidades);
  return {
    codigo: r.codigo,
    nome: r.nome,
    nomeCompleto: r.nome_completo ?? r.nome,
    dominio: (r.dominio ?? '').toLowerCase(),
    // Sem uso desde o endereço único (ADR-052): a instituição vem da sessão, não do endereço.
    enderecos: [],
    entradaPorDominio: r.entrada_por_dominio !== false,
    situacao: r.situacao,
    planilhas,
    pasta: r.pasta ?? undefined,
    administradoresIniciais: lista(r.administradores_iniciais),
    remetenteEmail: r.remetente_email?.trim().toLowerCase() || undefined,
    unidades: unidades.length ? unidades : UNIDADES_PADRAO,
    bancoProjeto: r.banco_projeto ?? undefined,
    bancoConexao: r.banco_conexao ?? undefined,
  };
}

/** Instituições cadastradas na rede (para descobrir a instituição pelo endereço; sem pessoas). */
export async function instituicoesCadastradas(p: Dados): Promise<Instituicao[]> {
  const [inst, assinaturas] = await Promise.all([lerTabela(p, Instituicoes), lerTabela(p, Assinaturas)]);
  const liberados = new Map(assinaturas.ativos().map((a) => [a.instituicao, appsLiberados(a.plano, (a.complementos ?? '').split(',').map((c) => c.trim()).filter((c): c is Complemento => (COMPLEMENTOS as readonly string[]).includes(c)))]));
  return inst.ativos().map((r) => {
    const i = instituicaoDoRegistro(r as RegInstituicao);
    const apps = liberados.get(i.codigo);
    const porPagamento = assinaturas.ativos().some((a) => a.instituicao === i.codigo && a.suspensa_por_falta_de_pagamento);
    return { ...i, ...(apps ? { appsLiberados: apps } : {}), ...(porPagamento ? { suspensaPorPagamento: true } : {}) };
  });
}

// ---------------------------------------------------------------------------
// Painel e cadastro
// ---------------------------------------------------------------------------

export interface LinhaInstituicao extends Instituicao {
  /** Acessos cadastrados no registro central (só a contagem). */
  acessos: number;
  id: string;
  versao: number;
}

export async function painelDaRede(p: Dados, quem: Autorizador) {
  exigir(quem);
  const [inst, admins] = await lerTabelas(p, [Instituicoes, AdministradoresRede] as const);
  const acessos = await contagemDeAcessos(p);
  return {
    instituicoes: inst
      .ativos()
      .map((r) => ({
        ...instituicaoDoRegistro(r as RegInstituicao),
        acessos: acessos.get(r.codigo) ?? 0,
        id: r.id,
        versao: r.versao,
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')) as LinhaInstituicao[],
    administradores: admins.ativos().map((a) => ({
      id: a.id,
      versao: a.versao,
      email: a.email,
      nome: a.nome,
    })),
  };
}

const DOMINIO = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;

export const esquemaCadastro = z.object({
  codigo: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_-]{2,40}$/, 'O código usa só letras minúsculas, números, - e _ (ex.: instituicao-exemplo).'),
  nome: z.string().trim().min(3, 'Informe o nome curto (ex.: Instituição Exemplo).'),
  nomeCompleto: z.string().trim().optional(),
  /** Obrigatório só com "Entrada pelo domínio" ligada (ou com e-mail de envio); vazio quando a instituição não tem domínio. */
  dominio: z.string().trim().toLowerCase().refine((v) => v === '' || DOMINIO.test(v), 'Informe o domínio dos e-mails, sem @ (ex.: instituicao.org.br).'),
  entradaPorDominio: z.boolean().default(true),
  /** Opcional (ADR-053). Link da pasta no Drive compartilhado (ou o ID): o Elo cria as planilhas dentro dela (ADR-018). */
  pasta: z.string().trim().optional(),
  administradoresIniciais: z.array(z.email('E-mail de administrador inválido.')),
  /** E-mail de envio dos avisos (ADR-027); vazio = a instituição não envia e-mail pelo Elo. */
  remetenteEmail: z.string().trim().toLowerCase().optional(),
  unidades: z.array(z.object({ codigo: z.string(), nome: z.string() })),
});
export type DadosInstituicao = z.input<typeof esquemaCadastro>;

export async function salvarInstituicao(p: Dados, quem: Autorizador, dados: DadosInstituicao, existente?: { id: string; versao: number }): Promise<string> {
  exigir(quem);
  const r = esquemaCadastro.safeParse(dados);
  if (!r.success) throw new ErroRede(r.error.issues[0]?.message ?? 'Confira os dados da instituição.');
  const d = r.data;
  const pasta = d.pasta ? idDaPasta(d.pasta) : null;
  if (d.pasta && !pasta) throw new ErroRede('O link da pasta não parece válido: abra a pasta no Drive e copie o endereço da barra do navegador (ou só o trecho depois de /folders/).');
  const tabela = await lerTabela(p, Instituicoes);
  const alvo = existente ? tabela.porId(existente.id) : undefined;
  // O cadastro guarda só o ID da pasta de anexos que o Elo cria (o resto vive no banco da instituição).
  const planilhas = alvo ? instituicaoDoRegistro(alvo as RegInstituicao).planilhas : {};
  // Pasta opcional (ADR-053): instituição sem Google Workspace funciona sem anexos. Mas quem já tem anexos não perde a pasta.
  if (!pasta && planilhas.anexos) throw new ErroRede('Esta instituição já tem anexos guardados. Para não perdê-los, mantenha a pasta.');
  // Administradores iniciais podem ter e-mail de qualquer domínio (ADR-052); ficam no registro central.
  if (d.entradaPorDominio && !d.dominio) throw new ErroRede('Informe o domínio dos e-mails, ou desligue a "Entrada pelo domínio de e-mail".');
  if (d.remetenteEmail && !d.dominio) throw new ErroRede('Informe o domínio da instituição: o e-mail de envio precisa ser dele.');
  if (d.remetenteEmail && !emailDoDominio(d.remetenteEmail, d.dominio))
    throw new ErroRede(`O e-mail de envio precisa ser do domínio da instituição (ex.: nao-responda@${d.dominio}).`);

  const outras = tabela
    .ativos()
    .filter((x) => x.id !== existente?.id)
    .map((x) => instituicaoDoRegistro(x as RegInstituicao));
  if (outras.some((o) => o.codigo === d.codigo)) throw new ErroRede(`Já existe uma instituição com o código "${d.codigo}".`);
  if (d.dominio && outras.some((o) => o.dominio === d.dominio)) throw new ErroRede(`O domínio ${d.dominio} já é de outra instituição.`);
  if (pasta && outras.some((o) => o.pasta === pasta)) throw new ErroRede('Essa pasta já é de outra instituição.');

  const campos = {
    codigo: d.codigo,
    nome: d.nome,
    nome_completo: d.nomeCompleto || null,
    dominio: d.dominio || null,
    entrada_por_dominio: d.entradaPorDominio,
    planilhas: JSON.stringify(planilhas),
    pasta,
    remetente_email: d.remetenteEmail || null,
    administradores_iniciais: d.administradoresIniciais.map((e) => e.toLowerCase()).join(', ') || null,
    unidades: d.unidades.map((u) => `${u.codigo}=${u.nome}`).join('; ') || null,
  };
  if (!existente) {
    const novo = await inserir(p, Instituicoes, { ...campos, situacao: 'preparacao' } as never, { email: quem.email });
    await registrarAuditoria(p, {
      usuario: quem.email,
      acao: 'inclusao',
      entidade: 'Instituicoes',
      registroId: novo.id,
    });
    await sincronizarAdministradoresIniciais(p, quem, d.codigo, d.administradoresIniciais);
    return novo.id;
  }
  if (!alvo || !alvo.ativo) throw new ErroRede('Instituição não encontrada.');
  if (alvo.codigo !== d.codigo) throw new ErroRede('O código de uma instituição não muda depois do cadastro.');
  const { colunasAlteradas } = await atualizar(p, Instituicoes, existente.id, existente.versao, campos as never, { email: quem.email });
  if (colunasAlteradas.length)
    await registrarAuditoria(p, {
      usuario: quem.email,
      acao: 'alteracao',
      entidade: 'Instituicoes',
      registroId: existente.id,
      detalhes: { colunas: colunasAlteradas },
    });
  await sincronizarAdministradoresIniciais(p, quem, d.codigo, d.administradoresIniciais);
  return existente.id;
}

export async function mudarSituacao(
  p: Dados,
  quem: Autorizador,
  id: string,
  versao: number,
  situacao: (typeof SITUACOES_INSTITUICAO)[number],
  motivo?: 'falta_de_pagamento',
): Promise<void> {
  exigir(quem);
  const alvo = (await lerTabela(p, Instituicoes)).porId(id);
  if (!alvo || !alvo.ativo) throw new ErroRede('Instituição não encontrada.');
  if (alvo.situacao === situacao) return;
  // Sem período grátis (#357): quem tem assinatura só sai da preparação com o primeiro pagamento marcado.
  if (situacao === 'ativa' && alvo.situacao === 'preparacao') {
    const a = (await lerTabela(p, Assinaturas)).ativos().find((x) => x.instituicao === alvo.codigo);
    if (a && !a.vencimento) throw new ErroRede('Marque o pagamento do primeiro ciclo antes de ativar.');
  }
  await atualizar(p, Instituicoes, id, versao, { situacao } as never, {
    email: quem.email,
  });
  await registrarAuditoria(p, {
    usuario: quem.email,
    acao: 'alteracao',
    entidade: 'Instituicoes',
    registroId: id,
    detalhes: motivo ? { colunas: ['situacao'], situacao, motivo } : { colunas: ['situacao'], situacao },
  });
  // Saiu da suspensão (à mão ou ao pagar): a marca "suspensa por falta de pagamento" não vale mais (#357).
  if (alvo.situacao === 'suspensa' && situacao !== 'suspensa') {
    const a = (await lerTabela(p, Assinaturas)).ativos().find((x) => x.instituicao === alvo.codigo);
    if (a?.suspensa_por_falta_de_pagamento) {
      await atualizar(p, Assinaturas, a.id, a.versao, { suspensa_por_falta_de_pagamento: false } as never, { email: quem.email });
      await registrarAuditoria(p, { usuario: quem.email, acao: 'alteracao', entidade: 'Assinaturas', registroId: a.id, detalhes: { colunas: ['suspensa_por_falta_de_pagamento'] } });
    }
  }
}

/**
 * E-mail de teste (ADR-027): manda uma mensagem curta, do e-mail de envio da instituição, à própria pessoa que
 * administra a rede, para confirmar a delegação no Google. Nada de dado da instituição vai na mensagem.
 */
export async function enviarEmailDeTeste(
  p: Dados,
  quem: Autorizador,
  instituicao: { id: string; nome: string; remetenteEmail?: string },
  enviador: EnviadorDeEmail | null,
): Promise<void> {
  exigir(quem);
  if (!instituicao.remetenteEmail || !enviador) throw new ErroRede('Esta instituição ainda não tem o e-mail de envio. Informe-o no cadastro e salve.');
  try {
    await enviador.enviar({
      para: [quem.email],
      assunto: 'Elo: e-mail de teste',
      texto: `Este é um e-mail de teste do Elo para a instituição ${instituicao.nome}.\n\nSe você recebeu, o envio está funcionando. Não é preciso responder.`,
    });
  } catch (erro) {
    throw new ErroRede(erro instanceof ErroEmail ? erro.message : 'Não foi possível enviar o e-mail de teste.');
  }
  await registrarAuditoria(p, { usuario: quem.email, acao: 'estrutura', entidade: 'Instituicoes', registroId: instituicao.id, detalhes: { email_de_teste: true } });
}

// ---------------------------------------------------------------------------
// Administradores da rede
// ---------------------------------------------------------------------------

export async function incluirAdministradorRede(
  p: Dados,
  quem: Autorizador,
  dominioOperadora: string,
  dados: { email: string; nome: string },
): Promise<void> {
  exigir(quem);
  const email = dados.email.trim().toLowerCase();
  if (!z.email().safeParse(email).success) throw new ErroRede('Informe um e-mail válido.');
  if (!email.endsWith(`@${dominioOperadora}`)) throw new ErroRede(`Use um e-mail da Operadora (@${dominioOperadora}).`);
  if (!dados.nome.trim()) throw new ErroRede('Informe o nome.');
  const admins = await lerTabela(p, AdministradoresRede);
  if (admins.ativos().some((a) => a.email.toLowerCase() === email)) throw new ErroRede('Essa pessoa já administra a rede.');
  const novo = await inserir(p, AdministradoresRede, { email, nome: dados.nome.trim() }, { email: quem.email });
  await registrarAuditoria(p, {
    usuario: quem.email,
    acao: 'inclusao',
    entidade: 'AdministradoresRede',
    registroId: novo.id,
  });
}

export async function retirarAdministradorRede(p: Dados, quem: Autorizador, id: string, versao: number): Promise<void> {
  exigir(quem);
  const admins = await lerTabela(p, AdministradoresRede);
  const alvo = admins.porId(id);
  if (!alvo || !alvo.ativo) throw new ErroRede('Administrador não encontrado.');
  if (alvo.email.toLowerCase() === quem.email.toLowerCase())
    throw new ErroRede('Você não pode retirar o seu próprio acesso. Peça a outra pessoa da Administração da rede.');
  await atualizar(p, AdministradoresRede, id, versao, { ativo: false } as never, { email: quem.email });
  await registrarAuditoria(p, {
    usuario: quem.email,
    acao: 'encerramento',
    entidade: 'AdministradoresRede',
    registroId: id,
    detalhes: { colunas: ['ativo'] },
  });
}

// ---------------------------------------------------------------------------
// Conferência técnica de uma instituição
// ---------------------------------------------------------------------------

export interface ConferenciaAnexos {
  ok: boolean;
  mensagem: string;
  /** "criada" (já existe), "sera_criada" (nasce ao aplicar a atualização) ou "lixeira". */
  situacao: 'criada' | 'sera_criada' | 'lixeira';
  /** ID da pasta de anexos, quando já existe (para o botão Abrir). */
  id?: string;
}

export interface ConferenciaInstituicao {
  /** Só quando a instituição tem pasta no cadastro. */
  pasta?: { ok: boolean; mensagem: string };
  /** Só quando a instituição tem pasta no cadastro. */
  anexos?: ConferenciaAnexos;
  /** `nao_preparada`: sem banco, ou banco ainda sem a configuração inicial. */
  estrutura: 'em_dia' | 'desatualizada' | 'nao_preparada' | 'sem_acesso';
  mensagemEstrutura: string;
}

/**
 * Testa, sem gravar nada, se a pasta de anexos existe e está compartilhada com a conta de serviço e se a
 * configuração inicial do banco da instituição (perfis e permissões) está em dia. `p` é o banco da instituição;
 * `null` enquanto o banco não foi criado. Lê só a configuração de perfis e permissões, nunca dados de pessoas.
 */
export async function conferirInstituicao(
  quem: Autorizador,
  p: Dados | null,
  inst: Instituicao,
  modulos: EstruturaDosModulos,
  pastas?: ArmazenamentoPastas,
): Promise<ConferenciaInstituicao> {
  exigir(quem);
  let pasta: ConferenciaInstituicao['pasta'];
  let anexos: ConferenciaAnexos | undefined;
  if (inst.pasta && pastas) {
    const c = await pastas.conferirPasta(inst.pasta);
    pasta = c.ok ? { ok: true, mensagem: `Pasta "${c.nome}": encontrada, num Drive compartilhado, e a conta de serviço pode criar arquivos nela.` } : { ok: false, mensagem: c.motivo };
    const id = inst.planilhas.anexos;
    if (!id) anexos = { ok: true, situacao: 'sera_criada', mensagem: 'Pasta de anexos: será criada ao aplicar a atualização.' };
    else if ((await pastas.situacao(id)) === 'lixeira')
      anexos = { ok: false, situacao: 'lixeira', id, mensagem: 'Pasta de anexos: está na lixeira do Drive. Restaure a pasta (o Elo nunca apaga nem recupera sozinho).' };
    else anexos = { ok: true, situacao: 'criada', id, mensagem: 'Pasta de anexos: criada.' };
  }
  if (!inst.pasta) pasta = { ok: true, mensagem: 'Sem pasta no Drive: a instituição funciona sem fotos, vídeos, currículos e anexos.' };
  if (!p)
    return {
      pasta,
      anexos,
      estrutura: 'nao_preparada',
      mensagemEstrutura: 'O banco da instituição ainda não pode ser conferido: crie o banco (ou use Atualizar banco) e confira de novo. Depois, aplique a atualização para gravar a configuração inicial.',
    };
  try {
    const est = await conferirEstrutura(p, modulos);
    return est.desatualizada
      ? { pasta, anexos, estrutura: 'desatualizada', mensagemEstrutura: 'Falta a configuração inicial ou há perfis e permissões novos nesta versão do Elo: use Aplicar atualização.' }
      : { pasta, anexos, estrutura: 'em_dia', mensagemEstrutura: 'Configuração em dia.' };
  } catch (erro) {
    if (erro instanceof ErroArmazenamento) return { pasta, anexos, estrutura: 'sem_acesso', mensagemEstrutura: erro.message };
    throw erro;
  }
}

// ---------------------------------------------------------------------------
// Aplicar a atualização do Elo em uma instituição, a partir da rede
// ---------------------------------------------------------------------------

export type PreparacaoInstituicao = ResultadoPreparacao;

/**
 * Grava no banco da instituição a configuração inicial (unidades do cadastro, áreas, perfis e permissões),
 * igual ao botão da Administração dentro da instituição. Nunca apaga nem altera o que já existe.
 * Registra auditoria na rede e na própria instituição (só as contagens).
 */
export async function prepararEstruturaDaInstituicao(
  rede: Dados,
  quem: Autorizador,
  p: Dados,
  inst: Instituicao,
  modulos: EstruturaDosModulos,
  registroId?: string,
): Promise<PreparacaoInstituicao> {
  exigir(quem);
  let r: ResultadoPreparacao;
  try {
    r = await prepararEstrutura(p, modulos, quem.email, inst.unidades);
  } catch (erro) {
    if (erro instanceof ErroArmazenamento) throw new ErroRede(`${inst.nome}: não foi possível aplicar a atualização. ${erro.message}`);
    throw erro;
  }
  const detalhes = { registrosIniciais: r.registrosIniciais };
  await registrarAuditoria(p, { usuario: quem.email, acao: 'estrutura', entidade: 'configuracao', detalhes: { ...detalhes, origem: 'rede' } });
  await registrarAuditoria(rede, { usuario: quem.email, acao: 'estrutura', entidade: 'Instituicoes', registroId: registroId ?? inst.codigo, detalhes });
  return r;
}

// ---------------------------------------------------------------------------
// Criar a pasta de anexos na pasta da instituição (ADR-018)
// ---------------------------------------------------------------------------

export interface ItemDaPasta {
  chave: string;
  nome: string;
  id: string;
  tipo: 'pasta';
}

export interface ResultadoDaPasta {
  criadas: ItemDaPasta[];
  jaExistiam: ItemDaPasta[];
  falhas: { chave: string; nome: string; motivo: string }[];
  /** A instituição com o ID da pasta de anexos gravado, para a etapa seguinte. */
  inst: Instituicao;
  versao: number;
}

/**
 * Para a pasta de anexos: usa a que o cadastro já tem; senão procura na pasta da instituição uma com a marca
 * do Elo; senão cria. Grava o ID no cadastro, com auditoria (colunas, nunca valores). Nunca apaga nem move
 * nada, nem usa item marcado de outra instituição.
 */
export async function garantirPastaDeAnexos(
  rede: Dados,
  quem: Autorizador,
  pastas: ArmazenamentoPastas,
  inst: Instituicao,
  registro: { id: string; versao: number },
): Promise<ResultadoDaPasta> {
  exigir(quem);
  // Sem pasta (instituição sem Google Workspace, ADR-053): nada a criar; o resto da configuração segue.
  if (!inst.pasta) return { criadas: [], jaExistiam: [], falhas: [], inst, versao: registro.versao };
  let conferida;
  try {
    conferida = await pastas.conferirPasta(inst.pasta);
  } catch (erro) {
    if (!(erro instanceof ErroArmazenamento)) throw erro;
    throw new ErroRede(`${inst.nome}: ${erro.message}`);
  }
  if (!conferida.ok) throw new ErroRede(`${inst.nome}: ${conferida.motivo}`);

  const ids = { ...inst.planilhas };
  const criadas: ItemDaPasta[] = [];
  const jaExistiam: ItemDaPasta[] = [];
  const falhas: ResultadoDaPasta['falhas'] = [];
  const chave = 'anexos';
  const nome = 'Pasta de anexos';
  const marca = `${inst.codigo}/${chave}`;
  const tipo = 'pasta' as const;
  try {
    const atual = ids[chave];
    const situacao = atual ? await pastas.situacao(atual) : undefined;
    if (situacao === 'lixeira') {
      falhas.push({ chave, nome, motivo: 'está na lixeira do Drive. Restaure a pasta; o Elo não cria outra no lugar.' });
    } else if (atual && situacao === 'existe') {
      // A marca protege contra duplicata mesmo que a pasta seja renomeada ou movida.
      await pastas.marcar(atual, marca).catch(() => undefined);
      jaExistiam.push({ chave, nome, id: atual, tipo });
    } else {
      const achada = await pastas.procurar(inst.pasta, marca);
      if (achada) {
        ids[chave] = achada;
        jaExistiam.push({ chave, nome, id: achada, tipo });
      } else {
        const id = await pastas.criar(inst.pasta, { nome: `Elo · ${inst.nome} · ${nome}`, tipo, marca });
        ids[chave] = id;
        criadas.push({ chave, nome, id, tipo });
      }
    }
  } catch (erro) {
    if (!(erro instanceof ErroArmazenamento)) throw erro;
    falhas.push({ chave, nome, motivo: erro.message });
  }

  let versao = registro.versao;
  if (ids[chave] !== inst.planilhas[chave]) {
    const { registro: novo, colunasAlteradas } = await atualizar(rede, Instituicoes, registro.id, registro.versao, { planilhas: JSON.stringify(ids) } as never, {
      email: quem.email,
    });
    versao = novo.versao;
    await registrarAuditoria(rede, { usuario: quem.email, acao: 'alteracao', entidade: 'Instituicoes', registroId: registro.id, detalhes: { colunas: colunasAlteradas, origem: 'pasta' } });
  }
  await registrarAuditoria(rede, {
    usuario: quem.email,
    acao: 'estrutura',
    entidade: 'Instituicoes',
    registroId: registro.id,
    detalhes: { origem: 'pasta', criadas: criadas.map((x) => x.chave), jaExistiam: jaExistiam.map((x) => x.chave), falhas: falhas.map((x) => x.chave) },
  });
  return { criadas, jaExistiam, falhas, inst: { ...inst, planilhas: ids }, versao };
}
