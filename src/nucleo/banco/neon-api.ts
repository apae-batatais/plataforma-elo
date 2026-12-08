/**
 * API do Neon (ADR-042, regra 8): cria o projeto de banco de cada instituição e devolve o endereço do dono do banco.
 * A chave da API (`NEON_API_KEY`) e os endereços de conexão nunca vão para mensagem, log, auditoria nem navegador.
 */
import { ErroBanco } from './banco';

const BASE = 'https://console.neon.tech/api/v2';

/** Erro do Neon com o motivo, para a conferência explicar em português simples (nunca carrega chave nem endereço). */
export class ErroNeon extends ErroBanco {
  constructor(
    mensagem: string,
    readonly motivo: 'chave' | 'nao_encontrado' | 'sem_resposta' | 'outro',
  ) {
    super(mensagem);
  }
}

/** O que o Elo precisa do Neon. Em testes e na demonstração há implementações sem rede. */
export interface ProjetosDeBanco {
  /** Cria o projeto (ou reaproveita o do mesmo nome, se já existe) e devolve o identificador. */
  criarProjeto(nome: string): Promise<{ projetoId: string }>;
  /** Endereço de conexão do dono do banco (o papel que cria tabelas). */
  conexaoDoDono(projetoId: string): Promise<string>;
  /** Confere só a chave da API (sem criar nada). Falha com `ErroNeon` e o motivo. */
  conferirChave(): Promise<void>;
  /** Região em que o projeto foi criado. `ErroNeon` com motivo `nao_encontrado` se o projeto não existe mais. */
  regiaoDoProjeto(projetoId: string): Promise<string>;
}

type Busca = typeof fetch;

/**
 * Motivo da recusa como o Neon escreveu, para a tela explicar o que corrigir. Sai sem a chave, sem
 * endereço de conexão e sem nada que pareça senha ou token; no máximo 160 caracteres.
 */
export function motivoDoNeon(corpo: string, chave: string): string {
  let texto = '';
  try {
    const json = JSON.parse(corpo) as { message?: unknown };
    if (typeof json.message === 'string') texto = json.message;
  } catch {
    return '';
  }
  if (chave) texto = texto.split(chave).join('•••');
  texto = texto
    .replace(/postgres(?:ql)?:\/\/\S+/gi, '•••')
    .replace(/\b(?:npg|napi)_\S+/gi, '•••')
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, '•••')
    .replace(/\s+/g, ' ')
    .trim();
  return texto.length > 160 ? `${texto.slice(0, 157)}...` : texto;
}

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
      throw new ErroNeon('Não foi possível falar com o Neon. Tente de novo.', 'sem_resposta');
    }
    if (!r.ok) {
      const motivo = r.status === 401 || r.status === 403 ? 'chave' : r.status === 404 ? 'nao_encontrado' : 'outro';
      const doNeon = motivoDoNeon(await r.text().catch(() => ''), chave);
      const dica = /org_id/i.test(doNeon) ? ' Use uma chave de API da organização do Neon (não a pessoal).' : '';
      throw new ErroNeon(
        `O Neon recusou o pedido (${r.status}). Confira a chave da API e o plano; nada foi alterado no Elo.${doNeon ? ` Motivo informado pelo Neon: "${doNeon}".` : ''}${dica}`,
        motivo,
      );
    }
    return (await r.json()) as T;
  }

  return {
    async conferirChave() {
      await chamar('GET', '/projects?limit=1');
    },
    async regiaoDoProjeto(projetoId) {
      const ficha = await chamar<{ project?: { region_id?: string } }>('GET', `/projects/${encodeURIComponent(projetoId)}`);
      return ficha.project?.region_id ?? '';
    },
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
      let ramo = ficha.project?.default_branch_id;
      if (!ramo) {
        // A ficha do projeto pode não trazer o ramo principal: procura na lista de ramos.
        const lista = await chamar<{ branches?: { id: string; name?: string; default?: boolean; primary?: boolean }[] }>(
          'GET',
          `/projects/${encodeURIComponent(projetoId)}/branches`,
        );
        const ramos = lista.branches ?? [];
        ramo = (ramos.find((b) => b.default) ?? ramos.find((b) => b.primary) ?? (ramos.length === 1 ? ramos[0] : undefined))?.id;
      }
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
