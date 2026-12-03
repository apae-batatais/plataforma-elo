/**
 * API do Neon (ADR-042, regra 8): cria o projeto de banco de cada instituição e devolve o endereço do dono do banco.
 * A chave da API (`NEON_API_KEY`) e os endereços de conexão nunca vão para mensagem, log, auditoria nem navegador.
 */
import { ErroBanco } from './banco';

const BASE = 'https://console.neon.tech/api/v2';

/** O que o Elo precisa do Neon. Em testes e na demonstração há implementações sem rede. */
export interface ProjetosDeBanco {
  /** Cria o projeto (ou reaproveita o do mesmo nome, se já existe) e devolve o identificador. */
  criarProjeto(nome: string): Promise<{ projetoId: string }>;
  /** Endereço de conexão do dono do banco (o papel que cria tabelas). */
  conexaoDoDono(projetoId: string): Promise<string>;
}

type Busca = typeof fetch;

export function projetosNeon(chave: string, regiao: string, buscar: Busca = fetch): ProjetosDeBanco {
  async function chamar<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
    let r: Response;
    try {
      r = await buscar(`${BASE}${caminho}`, {
        method: metodo,
        headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
      });
    } catch {
      throw new ErroBanco('Não foi possível falar com o Neon. Tente de novo.');
    }
    if (!r.ok) throw new ErroBanco(`O Neon recusou o pedido (${r.status}). Confira a chave da API e o plano; nada foi alterado no Elo.`);
    return (await r.json()) as T;
  }

  return {
    async criarProjeto(nome) {
      // Criar de novo reaproveita o projeto já criado com o mesmo nome.
      const achados = await chamar<{ projects?: { id: string; name: string }[] }>('GET', `/projects?search=${encodeURIComponent(nome)}&limit=10`);
      const igual = achados.projects?.find((p) => p.name === nome);
      if (igual) return { projetoId: igual.id };
      const criado = await chamar<{ project?: { id: string } }>('POST', '/projects', { project: { name: nome, region_id: regiao } });
      if (!criado.project?.id) throw new ErroBanco('O Neon não devolveu o projeto criado.');
      return { projetoId: criado.project.id };
    },
    async conexaoDoDono(projetoId) {
      const ficha = await chamar<{ project?: { default_branch_id?: string } }>('GET', `/projects/${encodeURIComponent(projetoId)}`);
      const ramo = ficha.project?.default_branch_id;
      if (!ramo) throw new ErroBanco('O Neon ainda não terminou de criar o projeto. Tente de novo em alguns instantes.');
      const bancos = await chamar<{ databases?: { name: string; owner_name: string }[] }>(
        'GET',
        `/projects/${encodeURIComponent(projetoId)}/branches/${encodeURIComponent(ramo)}/databases`,
      );
      const bd = bancos.databases?.[0];
      if (!bd) throw new ErroBanco('O Neon ainda não criou o banco do projeto. Tente de novo em alguns instantes.');
      const uri = await chamar<{ uri?: string }>(
        'GET',
        `/projects/${encodeURIComponent(projetoId)}/connection_uri?database_name=${encodeURIComponent(bd.name)}&role_name=${encodeURIComponent(bd.owner_name)}&pooled=false`,
      );
      if (!uri.uri) throw new ErroBanco('O Neon não devolveu o endereço de conexão.');
      return uri.uri;
    },
  };
}
