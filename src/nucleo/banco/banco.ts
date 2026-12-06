/**
 * Contrato do banco (ADR-042): a camada de aplicação fala com o Postgres só por aqui.
 * Há duas implementações: Neon (produção) e PGlite (demonstração, prévias e testes, sem conta nem rede).
 * Regras de negócio, permissões e auditoria continuam na camada de aplicação.
 */
export type Valor = string | number | boolean | null | Date | Record<string, unknown> | readonly unknown[];

export interface Consultas {
  /** Executa um comando SQL com parâmetros ($1, $2…) e devolve as linhas. */
  consultar<T = Record<string, unknown>>(sql: string, parametros?: readonly Valor[]): Promise<T[]>;
}

export interface Transacionavel {
  /** Executa tudo ou nada: se `fn` lançar erro, nada é gravado. */
  transacao<R>(fn: (tx: Consultas) => Promise<R>): Promise<R>;
}

export interface Banco extends Consultas, Transacionavel {
  /**
   * Executa com o papel de migração (o único que cria e altera tabelas). O papel da aplicação não tem
   * `DELETE` nas tabelas de registros nem `UPDATE` na auditoria.
   */
  administrar<R>(fn: (adm: Consultas & Transacionavel) => Promise<R>): Promise<R>;
  fechar(): Promise<void>;
}

/** Erro do banco com mensagem em português; nunca cita o endereço de conexão. */
export class ErroBanco extends Error {}

/** O banco da instituição está atrás do código (faltam migrações): o site pede para tentar de novo (regra 7). */
export class ErroBancoDesatualizado extends ErroBanco {
  constructor() {
    super('O Elo está sendo atualizado. Tente de novo em alguns minutos.');
  }
}

/** A instituição ainda não tem banco criado: a Administração da rede cria na área da rede (ADR-042). */
export class ErroBancoAusente extends ErroBanco {
  constructor(nome: string) {
    super(`O banco da instituição ${nome} ainda não foi criado. Peça à Administração da rede para criar o banco dela.`);
  }
}
