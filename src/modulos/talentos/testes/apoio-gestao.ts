/** Apoio dos testes de cargos (T2): Núcleo e Talentos no banco, com a demonstração fictícia e quem está logado. */
import { Autorizador } from '@/nucleo/acesso/autorizador';
import { lerTabelas, type Dados } from '@/nucleo/dados/tabela';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { criarBancoPglite } from '@/nucleo/banco/pglite';
import { popularDadosFicticios } from '@/nucleo/estrutura/dados-ficticios';
import { manifesto } from '../manifesto';
import { prepararEstrutura } from '@/nucleo/estrutura/preparar';
import { Atribuicoes, PerfilPermissoes, Servicos, TABELAS_DO_NUCLEO, Usuarios } from '@/nucleo/estrutura/tabelas';
import { TABELAS_TALENTOS } from '../dados/tabelas';

export const RH = 'dp@exemplo.local';
export const DIRETORIA = 'diretoria@exemplo.local';
export const ADMIN = 'admin@exemplo.local';
export const FUNCIONARIO = 'funcionario@exemplo.local';
export const COORDENACAO = 'coord.educacao@exemplo.local';
export const AGORA = new Date('2026-12-05T12:00:00Z');

export async function planilhasDeCargos(): Promise<Dados> {
  const p: Dados = { armazenamento: new ArmazenamentoNucleoBanco(await criarBancoPglite(), [...TABELAS_DO_NUCLEO, ...TABELAS_TALENTOS]) };
  await prepararEstrutura(p, { tabelas: [], perfis: [], permissoes: Object.entries(manifesto.permissoesPorPerfil).flatMap(([perfil, lista]) => lista.map((permissao) => ({ perfil, permissao }))) });
  await popularDadosFicticios(p);
  return p;
}

export async function como(p: Dados, email: string): Promise<Autorizador> {
  const [usuarios, atribuicoes, perfilPermissoes, servicos] = await lerTabelas(p, [Usuarios, Atribuicoes, PerfilPermissoes, Servicos] as const);
  return new Autorizador(email, { usuarios: usuarios.ativos(), atribuicoes: atribuicoes.ativos(), perfilPermissoes: perfilPermissoes.ativos(), servicos: servicos.todos() });
}
