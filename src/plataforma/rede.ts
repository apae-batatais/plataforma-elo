/**
 * A rede de instituições, do lado da plataforma (ADR-012): o cadastro da
 * Operadora (banco dela, ADR-042) e a lista de instituições usada para descobrir a instituição pelo
 * endereço. Somente servidor.
 *
 * - Produção: banco da Operadora (`BANCO_REDE_URL`); a variável REDE só diz o domínio e quem administra.
 * - Demonstração: rede fictícia em PGlite, com as duas instituições fictícias.
 * - A lista fica guardada por 1 minuto; salvar no cadastro limpa o cache.
 * - Enquanto a rede não tem nenhuma instituição ATIVA, valem as das variáveis (R1):
 *   cadastrar a primeira (em preparação) não tira ninguém do ar antes de ativar.
 */
import 'server-only';
import { idsPrevisiveis } from '@/nucleo/armazenamento/ids-previsiveis';
import { PastasGoogleDrive, PastasMemoria, type ArmazenamentoPastas } from '@/nucleo/armazenamento/pastas';
import { inserir, type Dados } from '@/nucleo/dados/tabela';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { aplicarMigracoes, migracoesDaRede, migracoesPendentes } from '@/nucleo/banco/migracoes';
import { criarBancoPglite } from '@/nucleo/banco/pglite';
import { criarBancoNeon } from '@/nucleo/banco/neon';
import { ErroConfiguracao, INSTITUICOES_DEMONSTRACAO, type ConfigGeral, type Instituicao, type Rede } from '@/nucleo/config';
import { registrarAcesso } from '@/nucleo/rede/acessos';
import { instituicoesCadastradas, TABELAS_DA_REDE } from '@/nucleo/rede/rede';
import { Assinaturas, Instituicoes } from '@/nucleo/rede/tabelas';
import { hojeEmBrasilia, planoDaInstituicao, somarDias, type PlanoDaInstituicao } from '@/nucleo/rede/assinatura';

export interface AplicacaoDaRede {
  rede: Rede;
  planilhas: Dados;
  /** A pasta de cada instituição no Drive compartilhado, onde o Elo cria as planilhas (ADR-018). */
  pastas: ArmazenamentoPastas;
}

/**
 * Pastas da demonstração: qualquer link vira uma pasta de Drive compartilhado fictícia,
 * exceto os que contêm "sem-permissao", que simulam a conta de serviço sem acesso.
 */
class PastasDaDemonstracao extends PastasMemoria {
  override async conferirPasta(pasta: string) {
    return pasta.includes('sem-permissao')
      ? { ok: false as const, motivo: 'A conta de serviço não pode criar arquivos na pasta: dê a ela o papel de Gerente de conteúdo.' }
      : { ok: true as const, nome: 'Elo · pasta da demonstração' };
  }
}

const dominioFicticio = (codigo: string) => (codigo === 'exemplo' ? 'exemplo.local' : 'modelo.local');

let promessa: Promise<AplicacaoDaRede | null> | undefined;

/** A planilha da rede, pronta (abas criadas). null quando a Operadora ainda não configurou a rede. */
export function aplicacaoDaRede(geral: ConfigGeral): Promise<AplicacaoDaRede | null> {
  promessa ??= montarRede(geral).catch((erro) => {
    promessa = undefined;
    throw erro;
  });
  return promessa;
}

async function montarRede(geral: ConfigGeral): Promise<AplicacaoDaRede | null> {
  if (geral.modo === 'demonstracao') {
    const banco = await criarBancoPglite({ migracoes: migracoesDaRede() });
    const planilhas: Dados = { armazenamento: new ArmazenamentoNucleoBanco(banco, TABELAS_DA_REDE), novoId: idsPrevisiveis('rede') };
    const autor = { email: 'demonstracao' };
    for (const i of INSTITUICOES_DEMONSTRACAO) {
      await inserir(
        planilhas,
        Instituicoes,
        {
          codigo: i.codigo,
          nome: i.nome,
          nome_completo: i.nomeCompleto,
          dominio: dominioFicticio(i.codigo),
          enderecos: null,
          entrada_por_dominio: true,
          situacao: 'ativa',
          // Na demonstração cada instituição usa um banco em memória; não há pasta no Drive.
          pasta: null,
          planilhas: '{}',
          administradores_iniciais: null,
          remetente_email: `nao-responda@${dominioFicticio(i.codigo)}`,
          unidades: i.unidades.map((u) => `${u.codigo}=${u.nome}`).join('; '),
        },
        autor,
      );
    }
    // Pessoa fictícia com acesso às duas primeiras instituições: mostra a escolha e a troca (ADR-052).
    for (const i of INSTITUICOES_DEMONSTRACAO.slice(0, 2)) await registrarAcesso(planilhas, 'demonstracao', 'duas.instituicoes@exemplo.local', i.codigo, 'cadastro');
    // Assinatura fictícia: a primeira instituição fica isenta; a segunda é Intermediário, mensal, vence em 3 dias, com Saúde.
    const segunda = INSTITUICOES_DEMONSTRACAO[1];
    if (segunda) {
      await inserir(
        planilhas,
        Assinaturas,
        {
          instituicao: segunda.codigo,
          plano: 'intermediario',
          ciclo: 'mensal',
          complementos: 'saude',
          vencimento: somarDias(hojeEmBrasilia(), 3),
          contato_cobranca: `cobranca@${dominioFicticio(segunda.codigo)}`,
          suspensa_por_falta_de_pagamento: false,
          aviso_vencimento_em: null,
          aviso_suspensao_em: null,
          observacao: null,
        },
        autor,
      );
    }
    // A terceira venceu há 3 dias (em tolerância): mostra a faixa de aviso; a rotina suspende no 6º dia.
    const terceira = INSTITUICOES_DEMONSTRACAO[2];
    if (terceira) {
      await inserir(
        planilhas,
        Assinaturas,
        {
          instituicao: terceira.codigo,
          plano: 'basico',
          ciclo: 'mensal',
          complementos: null,
          vencimento: somarDias(hojeEmBrasilia(), -3),
          contato_cobranca: `cobranca@${dominioFicticio(terceira.codigo)}`,
          suspensa_por_falta_de_pagamento: false,
          aviso_vencimento_em: null,
          aviso_suspensao_em: null,
          observacao: null,
        },
        autor,
      );
    }
    return { rede: geral.rede, planilhas, pastas: new PastasDaDemonstracao() };
  }
  if (!geral.rede) return null;
  // O cadastro da rede mora no banco da Operadora (ADR-042). O Drive só serve às pastas de anexos das instituições.
  const urlDoBanco = (process.env.BANCO_REDE_URL ?? '').trim();
  if (!urlDoBanco) throw new ErroConfiguracao('A hospedagem precisa da variável BANCO_REDE_URL (banco da Operadora) para a rede funcionar.');
  const { JWT } = await import('google-auth-library');
  const cliente = new JWT({ email: geral.contaServico.client_email, key: geral.contaServico.private_key, scopes: ['https://www.googleapis.com/auth/drive'] });
  const token = async () => {
    const { token } = await cliente.getAccessToken();
    if (!token) throw new Error('Não foi possível obter acesso ao Drive com a conta de serviço.');
    return token;
  };
  const banco = criarBancoNeon({ aplicacao: urlDoBanco, migracao: (process.env.BANCO_REDE_MIGRACAO_URL ?? '').trim() || undefined });
  // Aplicar migração exige a conexão de migração (BANCO_REDE_MIGRACAO_URL); sem ela, o erro diz o que falta.
  if ((await migracoesPendentes(banco, migracoesDaRede())).length) await aplicarMigracoes(banco, migracoesDaRede());
  const planilhas: Dados = { armazenamento: new ArmazenamentoNucleoBanco(banco, TABELAS_DA_REDE) };
  return { rede: geral.rede, planilhas, pastas: new PastasGoogleDrive(token) };
}

let lista: { em: number; valor: Promise<Instituicao[]> } | undefined;

/** As instituições do Elo: as cadastradas na rede (banco da Operadora). */
export function instituicoesDoElo(geral: ConfigGeral): Promise<Instituicao[]> {
  if (lista && Date.now() - lista.em < 60_000) return lista.valor;
  const valor = (async () => {
    const r = await aplicacaoDaRede(geral);
    if (!r) return [];
    const daRede = await instituicoesCadastradas(r.planilhas);
    if (geral.modo === 'demonstracao') {
      // Instituições fictícias cadastradas na demonstração ganham um banco em memória como as outras.
      return daRede.map((i) => ({ ...i, planilhas: {} }));
    }
    return daRede;
  })();
  lista = { em: Date.now(), valor };
  valor.catch(() => (lista = undefined));
  return valor;
}

export function esquecerInstituicoes() {
  lista = undefined;
}

/** O plano da instituição (só leitura, sem pagamentos). Nulo = isenta ou sem rede. */
export async function planoDaInstituicaoAtual(geral: ConfigGeral, codigo: string): Promise<PlanoDaInstituicao | null> {
  const r = await aplicacaoDaRede(geral);
  return r ? planoDaInstituicao(r.planilhas, codigo) : null;
}
