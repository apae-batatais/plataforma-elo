/**
 * Tabelas do Núcleo, guardadas na planilha "nucleo" e na planilha "auditoria".
 *
 * Referências a unidades, áreas, serviços e perfis usam o CÓDIGO (legível na
 * planilha); referências a pessoas usam o id.
 */
import { z } from 'zod';
import { booleano, dataOpcional, definirTabela, numeroOpcional, texto, textoOpcional, type Registro } from '@/nucleo/dados/tabela';

export const EIXOS = ['assistencia_social', 'educacao', 'saude'] as const;
export const PAPEIS = ['atendido', 'familiar', 'colaborador', 'voluntario', 'doador', 'parceiro'] as const;
export const ESCOPOS = ['global', 'unidade', 'area', 'servico'] as const;
export type EscopoTipo = (typeof ESCOPOS)[number];

const codigo = () => z.preprocess((v) => String(v ?? '').trim(), z.string().regex(/^[a-z0-9_]+$/, 'código em minúsculas, sem espaços'));

// Organização -------------------------------------------------------------
export const Unidades = definirTabela({
  schema: 'nucleo',
  tabela: 'Unidades',
  esquema: z.object({ codigo: codigo(), nome: texto() }),
});

export const Areas = definirTabela({
  schema: 'nucleo',
  tabela: 'Areas',
  esquema: z.object({ codigo: codigo(), nome: texto() }),
});

export const Servicos = definirTabela({
  schema: 'nucleo',
  tabela: 'Servicos',
  esquema: z.object({
    codigo: codigo(),
    nome: texto(),
    /** Não é mais preenchido (o serviço se liga à área). Mantido para os registros antigos. */
    eixo: z.preprocess((v) => (v === '' || v == null ? null : v), z.enum(EIXOS).nullable()),
    unidade: codigo(),
    area: textoOpcional(),
    vagas: numeroOpcional(),
    inicio: dataOpcional(),
    fim: dataOpcional(),
  }),
});

// Cadastro Único de Pessoas -------------------------------------------------
export const Pessoas = definirTabela({
  schema: 'nucleo',
  tabela: 'Pessoas',
  esquema: z.object({
    nome: texto(),
    nome_social: textoOpcional(),
    data_nascimento: dataOpcional(),
    cpf: textoOpcional(),
    nis: textoOpcional(),
    email: textoOpcional(),
    telefone: textoOpcional(),
    cidade: textoOpcional(),
    uf: textoOpcional(),
    bairro: textoOpcional(),
    cep: textoOpcional(),
  }),
  sigilo: { data_nascimento: 'pessoal', cpf: 'pessoal', nis: 'pessoal', telefone: 'pessoal', bairro: 'pessoal', uf: 'pessoal', cep: 'pessoal' },
});

export const Papeis = definirTabela({
  schema: 'nucleo',
  tabela: 'Papeis',
  esquema: z.object({ pessoa_id: texto(), papel: z.enum(PAPEIS), inicio: dataOpcional(), fim: dataOpcional() }),
});

export const VinculosFamiliares = definirTabela({
  schema: 'nucleo',
  tabela: 'VinculosFamiliares',
  esquema: z.object({
    pessoa_id: texto(),
    relacionado_id: texto(),
    parentesco: texto(),
    responsavel_legal: booleano(),
    cuidador_principal: booleano(),
    inicio: dataOpcional(),
    fim: dataOpcional(),
  }),
});

export const VinculosServico = definirTabela({
  schema: 'nucleo',
  tabela: 'VinculosServico',
  esquema: z.object({
    pessoa_id: texto(),
    servico: codigo(),
    entrada: dataOpcional(),
    saida: dataOpcional(),
    motivo_saida: textoOpcional(),
  }),
});

// Acesso -------------------------------------------------------------------
export const Usuarios = definirTabela({
  schema: 'nucleo',
  tabela: 'Usuarios',
  esquema: z.object({ email: z.preprocess((v) => String(v ?? '').trim().toLowerCase(), z.email()), pessoa_id: textoOpcional() }),
});

export const Perfis = definirTabela({
  schema: 'nucleo',
  tabela: 'Perfis',
  esquema: z.object({ codigo: codigo(), nome: texto(), descricao: textoOpcional() }),
});

export const PerfilPermissoes = definirTabela({
  schema: 'nucleo',
  tabela: 'PerfilPermissoes',
  esquema: z.object({
    perfil: codigo(),
    permissao: z.preprocess((v) => String(v ?? '').trim(), z.string().regex(/^[a-z0-9_]+(\.[a-z0-9_]+)+$/)),
  }),
});

export const Atribuicoes = definirTabela({
  schema: 'nucleo',
  tabela: 'Atribuicoes',
  esquema: z.object({
    usuario_email: z.preprocess((v) => String(v ?? '').trim().toLowerCase(), z.email()),
    perfil: codigo(),
    escopo_tipo: z.enum(ESCOPOS),
    escopo: textoOpcional(),
    inicio: dataOpcional(),
    fim: dataOpcional(),
  }),
});

// Encarregado de dados (DPO, LGPD) ---------------------------------------
export const Encarregados = definirTabela({
  schema: 'nucleo',
  tabela: 'Encarregados',
  esquema: z.object({
    nome: texto(),
    tipo: z.enum(['fisica', 'juridica']),
    /** Só dígitos: CPF (11) ou CNPJ (14). */
    documento: texto(),
    email: z.preprocess((v) => String(v ?? '').trim().toLowerCase(), z.email()),
    inicio: dataOpcional(),
    fim: dataOpcional(),
  }),
  sigilo: { documento: 'pessoal' },
});

// Credenciais de serviços externos, por instituição (ADR-028) ----------------
export const SERVICOS_DE_CREDENCIAL = ['instagram'] as const;
export const SITUACOES_DE_CREDENCIAL = ['conectada', 'expirando', 'expirada', 'desconectada'] as const;

export const Credenciais = definirTabela({
  schema: 'nucleo',
  tabela: 'Credenciais',
  esquema: z.object({
    instituicao: texto(),
    servico: z.enum(SERVICOS_DE_CREDENCIAL),
    /** Identificação da conta no serviço (ex.: nome de usuário do Instagram). */
    conta: textoOpcional(),
    /** Texto cifrado (AES-256-GCM). Vazio quando desconectada. Nunca sai da camada de aplicação. */
    valor_cifrado: textoOpcional(),
    vence_em: textoOpcional(),
    situacao: z.enum(SITUACOES_DE_CREDENCIAL),
    conectado_por: textoOpcional(),
    conectado_em: textoOpcional(),
  }),
  sigilo: { valor_cifrado: 'sensivel', conectado_por: 'pessoal' },
});

// Auditoria (planilha própria, somente inclusão) ---------------------------
export const ACOES_AUDITORIA = ['leitura', 'inclusao', 'alteracao', 'encerramento', 'exportacao', 'entrada', 'estrutura'] as const;

export const RegistrosAuditoria = definirTabela({
  schema: 'auditoria',
  tabela: 'Registros',
  modo: 'somente_inclusao',
  esquema: z.object({
    ocorrido_em: texto(),
    usuario: texto(),
    acao: z.enum(ACOES_AUDITORIA),
    entidade: texto(),
    registro_id: textoOpcional(),
    detalhes: textoOpcional(),
  }),
});

/** Feriados da instituição: dias que não contam como úteis nos prazos dos apps. */
export const Feriados = definirTabela({
  schema: 'nucleo',
  tabela: 'Feriados',
  esquema: z.object({ data: texto(), nome: texto() }),
});

export const TABELAS_DO_NUCLEO = [
  Unidades, Areas, Servicos, Pessoas, Papeis, VinculosFamiliares, VinculosServico,
  Usuarios, Perfis, PerfilPermissoes, Atribuicoes, Encarregados, Credenciais, Feriados, RegistrosAuditoria,
] as const;

// Tipos dos registros ------------------------------------------------------
export type RegServico = Registro<typeof Servicos.esquema>;
export type RegPessoa = Registro<typeof Pessoas.esquema>;
export type RegPapel = Registro<typeof Papeis.esquema>;
export type RegVinculoFamiliar = Registro<typeof VinculosFamiliares.esquema>;
export type RegVinculoServico = Registro<typeof VinculosServico.esquema>;
export type RegUsuario = Registro<typeof Usuarios.esquema>;
export type RegPerfil = Registro<typeof Perfis.esquema>;
export type RegPerfilPermissao = Registro<typeof PerfilPermissoes.esquema>;
export type RegEncarregado = Registro<typeof Encarregados.esquema>;
export type RegCredencial = Registro<typeof Credenciais.esquema>;
export type RegFeriado = Registro<typeof Feriados.esquema>;
export type RegAtribuicao = Registro<typeof Atribuicoes.esquema>;
