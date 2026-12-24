/** Candidatos fictícios da demonstração: nenhum nome, e-mail ou currículo real (regra 9). */
import { inserir, type Dados } from '@/nucleo/dados/tabela';
import { Divulgacao, Cargos, Caracteristicas, CaracteristicasCargo, Candidatos, Curriculos, Experiencias, Formacoes, PerguntasFit } from './tabelas';
import { hashDaSenha } from '../dominio/seguranca';

export const SENHA_DA_DEMONSTRACAO = 'demonstracao1';
export const EMAIL_DEMONSTRACAO = 'candidato1@exemplo.invalid';

export async function popularTalentosFicticio(p: Dados, agora = new Date()): Promise<void> {
  const autoria = { email: 'sistema', agora: () => agora };
  const hash = await hashDaSenha(SENHA_DA_DEMONSTRACAO);
  for (const n of [1, 2]) {
    const c = await inserir(p, Candidatos, { nome: `Candidato ${n}`, email: `candidato${n}@exemplo.invalid`, senha_hash: hash, confirmado: true, ultima_atividade_em: agora.toISOString() }, autoria);
    await inserir(p, Curriculos, { candidato_id: c.id, resumo: 'Resumo de exemplo.', telefone: null, cidade: 'Cidade de exemplo' }, autoria);
    await inserir(p, Formacoes, { candidato_id: c.id, curso: 'Curso de exemplo', instituicao_ensino: 'Escola de exemplo', nivel: 'medio', situacao: 'concluido', inicio: '2018-02-01', fim: '2020-12-15' }, autoria);
    await inserir(p, Experiencias, { candidato_id: c.id, empresa: 'Empresa de exemplo', cargo: 'Cargo de exemplo', atividades: 'Atividades de exemplo.', inicio: '2021-03-01', fim: null }, autoria);
  }
  await popularCargosFicticios(p, agora);
  await popularDivulgacaoFicticia(p, agora);
}

/** Conteúdo de exemplo da página pública (#438): um depoimento com confirmação antiga, para conferir o aviso da edição. */
export async function popularDivulgacaoFicticia(p: Dados, agora = new Date()): Promise<void> {
  const autoria = { email: 'sistema', agora: () => agora };
  const antiga = new Date(agora);
  antiga.setUTCMonth(antiga.getUTCMonth() - 7);
  const depoimentos = [
    { nome: 'Pessoa de exemplo 1', cargo: 'Cargo de exemplo', texto: 'Texto de exemplo: aqui a pessoa conta como é trabalhar na instituição.', consentimento: { em: antiga.toISOString(), por: 'sistema' } },
    { nome: 'Pessoa de exemplo 2', cargo: 'Outro cargo de exemplo', texto: 'Segundo texto de exemplo, mais curto.', consentimento: { em: agora.toISOString(), por: 'sistema' } },
  ];
  const numeros = [
    { valor: '1.200', legenda: 'pessoas atendidas por ano (exemplo)' },
    { valor: '30 anos', legenda: 'de história (exemplo)' },
    { valor: '+50', legenda: 'profissionais na equipe (exemplo)' },
  ];
  const beneficios = [{ texto: 'Benefício de exemplo 1' }, { texto: 'Benefício de exemplo 2' }, { texto: 'Benefício de exemplo 3' }, { texto: 'Benefício de exemplo 4' }];
  await inserir(p, Divulgacao, { depoimentos: JSON.stringify(depoimentos), numeros: JSON.stringify(numeros), beneficios: JSON.stringify(beneficios) }, autoria);
}

/** Um cargo de exemplo, com duas características e suas perguntas (sem nome real de cargo ou instituição). */
export async function popularCargosFicticios(p: Dados, agora = new Date()): Promise<void> {
  const autoria = { email: 'sistema', agora: () => agora };
  const cargo = await inserir(p, Cargos, { nome: 'Cargo de exemplo', descricao: 'Cargo fictício para conferir a tela.' }, autoria);
  const paciencia = await inserir(p, Caracteristicas, { nome: 'Característica de exemplo 1' }, autoria);
  const trabalhoEmEquipe = await inserir(p, Caracteristicas, { nome: 'Característica de exemplo 2' }, autoria);
  await inserir(p, CaracteristicasCargo, { cargo_id: cargo.id, caracteristica_id: paciencia.id, nivel_esperado: 5 }, autoria);
  await inserir(p, CaracteristicasCargo, { cargo_id: cargo.id, caracteristica_id: trabalhoEmEquipe.id, nivel_esperado: 3 }, autoria);
  await inserir(p, PerguntasFit, { caracteristica_id: paciencia.id, texto: 'Pergunta de exemplo 1: concordo com a frase de exemplo.', escala_max: 5 }, autoria);
  await inserir(p, PerguntasFit, { caracteristica_id: trabalhoEmEquipe.id, texto: 'Pergunta de exemplo 2: concordo com a frase de exemplo.', escala_max: 5 }, autoria);
}
