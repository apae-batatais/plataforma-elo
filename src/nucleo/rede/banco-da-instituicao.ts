/**
 * Banco de cada instituição, do lado da Administração da rede (ADR-042, entrega 3): criar o banco, atualizar
 * (migrações pendentes) e conferir a situação. Só quem administra a rede faz; toda alteração registra auditoria
 * com as colunas, nunca com o endereço de conexão.
 */
import type { Planilhas } from '@/nucleo/armazenamento/tabela';
import { atualizar, lerTabela } from '@/nucleo/armazenamento/tabela';
import type { Autorizador } from '@/nucleo/acesso/autorizador';
import { registrarAuditoria } from '@/nucleo/auditoria/auditoria';
import { ErroBanco } from '@/nucleo/banco/banco';
import { atualizarBancoDaInstituicao, criarBancoDaInstituicao, situacaoDoBanco, type FabricaDeBancos, type SituacaoDoBanco } from '@/nucleo/banco/provisionar';
import { ErroRede, exigir } from './rede';
import { Instituicoes } from './tabelas';

async function achar(p: Planilhas, id: string) {
  const alvo = (await lerTabela(p, Instituicoes)).porId(id);
  if (!alvo || !alvo.ativo) throw new ErroRede('Instituição não encontrada.');
  return alvo;
}

/** Erro do banco vira aviso em português da rede (sem endereço nem mensagem do banco). */
const comoErroDaRede = (e: unknown, padrao: string): never => {
  throw new ErroRede(e instanceof ErroBanco ? e.message : padrao);
};

export async function situacaoDoBancoDaInstituicao(p: Planilhas, quem: Autorizador, fabrica: FabricaDeBancos, id: string): Promise<SituacaoDoBanco> {
  exigir(quem);
  const alvo = await achar(p, id);
  return situacaoDoBanco(fabrica, alvo.codigo, alvo.banco_conexao ?? undefined);
}

/**
 * Cria o banco da instituição. Falha no meio não deixa nada pela metade: o projeto já criado fica no cadastro e
 * criar de novo reaproveita o projeto (nada é duplicado). Com o banco já criado e em dia, não faz nada de novo.
 */
export async function criarBancoDaInstituicaoNaRede(p: Planilhas, quem: Autorizador, fabrica: FabricaDeBancos, id: string): Promise<{ migracoesAplicadas: number[] }> {
  exigir(quem);
  let alvo = await achar(p, id);
  const grava = async (campos: { banco_projeto?: string; banco_conexao?: string }) => {
    const r = await atualizar(p, Instituicoes, alvo.id, alvo.versao, campos as never, { email: quem.email });
    alvo = { ...alvo, ...campos, versao: alvo.versao + 1 };
    if (r.colunasAlteradas.length)
      await registrarAuditoria(p, { usuario: quem.email, acao: 'alteracao', entidade: 'Instituicoes', registroId: alvo.id, detalhes: { colunas: r.colunasAlteradas } });
  };
  try {
    const criado = await criarBancoDaInstituicao(
      fabrica,
      { codigo: alvo.codigo, projetoId: alvo.banco_projeto ?? undefined, conexaoCifrada: alvo.banco_conexao ?? undefined },
      (projetoId) => grava({ banco_projeto: projetoId }),
    );
    if (criado.conexaoCifrada !== alvo.banco_conexao || criado.projetoId !== alvo.banco_projeto) await grava({ banco_projeto: criado.projetoId, banco_conexao: criado.conexaoCifrada });
    await registrarAuditoria(p, { usuario: quem.email, acao: 'estrutura', entidade: 'Instituicoes', registroId: alvo.id, detalhes: { banco: 'criado', migracoes: criado.migracoesAplicadas } });
    return { migracoesAplicadas: criado.migracoesAplicadas };
  } catch (e) {
    return comoErroDaRede(e, 'Não foi possível criar o banco. Nada foi alterado. Tente de novo.');
  }
}

/** "Atualizar banco": aplica as migrações que faltam no banco da instituição. */
export async function atualizarBancoDaInstituicaoNaRede(p: Planilhas, quem: Autorizador, fabrica: FabricaDeBancos, id: string): Promise<{ migracoesAplicadas: number[] }> {
  exigir(quem);
  const alvo = await achar(p, id);
  if (!alvo.banco_conexao) throw new ErroRede('Esta instituição ainda não tem banco. Use "Criar banco".');
  try {
    const feitas = await atualizarBancoDaInstituicao(fabrica, alvo.codigo, alvo.banco_conexao);
    if (feitas.length)
      await registrarAuditoria(p, { usuario: quem.email, acao: 'estrutura', entidade: 'Instituicoes', registroId: alvo.id, detalhes: { banco: 'atualizado', migracoes: feitas } });
    return { migracoesAplicadas: feitas };
  } catch (e) {
    return comoErroDaRede(e, 'Não foi possível atualizar o banco. Nada foi alterado. Tente de novo.');
  }
}
