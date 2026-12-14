/** Campos do cadastro que o DE-PARA oferece e os títulos reconhecidos (sem dependência de servidor). */
import type { CampoDePara } from '@/nucleo/importacao/planilha';
import type { DadosDaPessoa } from './gravacao';

export type CampoPessoa = keyof DadosDaPessoa;

export const CAMPOS_PESSOA: (CampoDePara<CampoPessoa> & { dica?: string })[] = [
  { chave: 'nome', rotulo: 'Nome completo', obrigatorio: true, sinonimos: ['nome', 'nome completo', 'pessoa', 'atendido', 'aluno', 'usuario'] },
  { chave: 'cpf', rotulo: 'CPF', sinonimos: ['cpf', 'cpf mf', 'documento'] },
  { chave: 'nis', rotulo: 'NIS', sinonimos: ['nis', 'pis', 'nis pis', 'numero social'] },
  { chave: 'email', rotulo: 'E-mail', sinonimos: ['e mail', 'email', 'correio eletronico'] },
  { chave: 'telefone', rotulo: 'Telefone', sinonimos: ['telefone', 'celular', 'fone', 'contato'] },
  { chave: 'cidade', rotulo: 'Cidade', sinonimos: ['cidade', 'municipio'] },
  { chave: 'bairro', rotulo: 'Bairro', sinonimos: ['bairro'] },
  { chave: 'uf', rotulo: 'UF', sinonimos: ['uf', 'estado'] },
  { chave: 'cep', rotulo: 'CEP', sinonimos: ['cep'] },
  { chave: 'dataNascimento', rotulo: 'Data de nascimento', dica: 'Ajuda a achar quem já está no cadastro.', sinonimos: ['nascimento', 'data de nascimento', 'data nasc', 'data nascimento', 'dt nascimento'] },
  { chave: 'nomeSocial', rotulo: 'Nome social', sinonimos: ['nome social', 'apelido'] },
];

