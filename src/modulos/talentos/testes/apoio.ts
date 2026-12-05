import { ErroConflito, lerTabela, type Planilhas } from '@/nucleo/armazenamento/tabela';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { criarBancoPglite } from '@/nucleo/banco/pglite';
import { EnviadorMemoria } from '@/nucleo/email/email';
import { TABELAS_DO_NUCLEO } from '@/nucleo/estrutura/tabelas';
import { cadastrar, confirmarEmail, type ContextoConta } from '../aplicacao/conta';
import { LimiteDeTentativas } from '../dominio/seguranca';
import { TABELAS_TALENTOS, Candidatos } from '../dados/tabelas';

export { ErroConflito };
export const AGORA = new Date('2026-12-01T12:00:00Z');

/** Banco de uma instituição de teste (PGlite com as mesmas migrações do Neon). */
export async function abrir() {
  const banco = await criarBancoPglite();
  const p: Planilhas = { armazenamento: new ArmazenamentoNucleoBanco(banco, [...TABELAS_DO_NUCLEO, ...TABELAS_TALENTOS]), idDe: (c) => c };
  const email = new EnviadorMemoria('nao-responda@exemplo.local');
  const ctx: ContextoConta = { email, enderecoBase: 'https://inst.exemplo.local', agora: AGORA, limite: new LimiteDeTentativas() };
  return { banco, p, email, ctx };
}

export function tokenDoEmail(email: EnviadorMemoria): string {
  const ultima = email.enviadas.at(-1)!;
  return /codigo=([\w-]+)/.exec(ultima.texto)![1];
}

/** Candidato já confirmado. */
export async function candidatoConfirmado(a: Awaited<ReturnType<typeof abrir>>, email = 'candidato1@exemplo.invalid', senha = 'senha-de-exemplo') {
  const { id } = await cadastrar(a.p, { nome: 'Candidato 1', email, senha }, a.ctx);
  await confirmarEmail(a.p, tokenDoEmail(a.email), AGORA);
  return { id, email, senha, sessao: { tipo: 'candidato' as const, candidatoId: id } };
}

export const candidatos = async (p: Planilhas) => (await lerTabela(p, Candidatos)).todos();
