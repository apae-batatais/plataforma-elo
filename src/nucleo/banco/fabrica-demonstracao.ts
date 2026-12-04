/**
 * Fábrica de bancos sem rede (demonstração, prévias e testes): cada "projeto" é um PGlite na memória do servidor.
 * Faz o mesmo caminho da produção (criar projeto, migrar, criar o papel da aplicação) sem conta no Neon.
 */
import type { Banco, Consultas } from './banco';
import type { Conexao } from './conexao';
import type { FabricaDeBancos } from './provisionar';
import { criarBancoPglite } from './pglite';

/** Região exibida na demonstração (não há conta no Neon). */
export const REGIAO_DA_DEMONSTRACAO = 'aws-sa-east-1';

export function fabricaDeDemonstracao(): FabricaDeBancos & { projetosCriados: string[] } {
  const bancos = new Map<string, Promise<Banco>>();
  const projetosCriados: string[] = [];
  const chave = (uri: string) => new URL(uri).host;
  return {
    projetosCriados,
    projetos: {
      async criarProjeto(nome) {
        const projetoId = `demo-${nome}`;
        if (!projetosCriados.includes(projetoId)) projetosCriados.push(projetoId);
        return { projetoId };
      },
      async conferirChave() {},
      async regiaoDoProjeto() {
        return REGIAO_DA_DEMONSTRACAO;
      },
      async conexaoDoDono(projetoId) {
        return `demo://dono:segredo@${projetoId}/banco`;
      },
    },
    abrir(conexao: Conexao): Banco {
      const k = chave(conexao.aplicacao);
      if (!bancos.has(k)) bancos.set(k, criarBancoPglite({ semMigracoes: true }));
      const aberto = bancos.get(k)!;
      const pelo = <R>(f: (b: Banco) => Promise<R>) => aberto.then(f);
      const banco: Banco = {
        consultar: (sql, p) => pelo((b) => b.consultar(sql, p)),
        transacao: (fn) => pelo((b) => b.transacao(fn)),
        administrar: <R>(fn: (adm: Consultas & { transacao: Banco['transacao'] }) => Promise<R>) => pelo((b) => b.administrar(fn)),
        // O banco da demonstração fica vivo no servidor; fechar não o apaga.
        fechar: async () => undefined,
      };
      return banco;
    },
  };
}
