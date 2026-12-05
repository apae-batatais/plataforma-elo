/** Candidatos fictícios da demonstração: nenhum nome, e-mail ou currículo real (regra 9). */
import { inserir, type Planilhas } from '@/nucleo/armazenamento/tabela';
import { Candidatos, Curriculos, Experiencias, Formacoes } from './tabelas';
import { hashDaSenha } from '../dominio/seguranca';

export const SENHA_DA_DEMONSTRACAO = 'demonstracao1';
export const EMAIL_DEMONSTRACAO = 'candidato1@exemplo.invalid';

export async function popularTalentosFicticio(p: Planilhas, agora = new Date()): Promise<void> {
  const autoria = { email: 'sistema', agora: () => agora };
  const hash = await hashDaSenha(SENHA_DA_DEMONSTRACAO);
  for (const n of [1, 2]) {
    const c = await inserir(p, Candidatos, { nome: `Candidato ${n}`, email: `candidato${n}@exemplo.invalid`, senha_hash: hash, confirmado: true, ultima_atividade_em: agora.toISOString() }, autoria);
    await inserir(p, Curriculos, { candidato_id: c.id, resumo: 'Resumo de exemplo.', telefone: null, cidade: 'Cidade de exemplo' }, autoria);
    await inserir(p, Formacoes, { candidato_id: c.id, curso: 'Curso de exemplo', instituicao_ensino: 'Escola de exemplo', nivel: 'medio', situacao: 'concluido', inicio: '2018-02-01', fim: '2020-12-15' }, autoria);
    await inserir(p, Experiencias, { candidato_id: c.id, empresa: 'Empresa de exemplo', cargo: 'Cargo de exemplo', atividades: 'Atividades de exemplo.', inicio: '2021-03-01', fim: null }, autoria);
  }
}
