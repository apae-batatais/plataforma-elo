/**
 * Talentos como app no menu (ADR-054): as telas dos colaboradores moram em `/talentos`.
 * A porta pública do candidato fica fora do manifesto, em `/talentos-vagas` (como a Rede).
 */
import { defineModulo } from '@/nucleo/modulos/manifesto';

export const ID_TALENTOS = 'talentos';

const VAGAS = ['talentos.vagas.gerenciar', 'talentos.candidaturas.ver_todas', 'talentos.candidaturas.avancar'];

export const manifesto = defineModulo({
  id: ID_TALENTOS,
  nome: 'Talentos',
  descricao: 'Cargos, vagas e candidatos: abra vagas, acompanhe cada etapa e cuide da divulgação.',
  icone: 'vagas',
  schema: 'talentos',
  rota: '/talentos',
  permissaoAcesso: [...VAGAS, 'talentos.cargos.gerenciar', 'talentos.modelos_etapas.gerenciar', 'talentos.divulgacao.gerenciar'],
  menu: [
    { rotulo: 'Vagas e candidatos', caminho: '/', permissao: VAGAS },
    { rotulo: 'Cargos', caminho: '/cargos', permissao: 'talentos.cargos.gerenciar' },
    { rotulo: 'Modelos de etapas', caminho: '/modelos-etapas', permissao: 'talentos.modelos_etapas.gerenciar' },
    { rotulo: 'Divulgação do Talentos', caminho: '/divulgacao', permissao: 'talentos.divulgacao.gerenciar' },
  ],
  permissoes: {
    'talentos.cargos.gerenciar': 'Cadastrar cargos, características e perguntas do fit cultural',
    'talentos.modelos_etapas.gerenciar': 'Montar modelos de etapas do processo seletivo',
    'talentos.vagas.gerenciar': 'Abrir, editar e encerrar vagas',
    'talentos.candidaturas.ver_todas': 'Ver as candidaturas de todas as vagas',
    'talentos.candidaturas.avancar': 'Avançar, aprovar ou reprovar candidaturas das vagas do próprio escopo',
    'talentos.divulgacao.gerenciar': 'Cuidar do texto e das imagens da página pública do Talentos',
  },
  eventos: { publica: [], consome: [] },
  indicadores: [],
  permissoesPorPerfil: {
    departamento_pessoal: [
      'talentos.cargos.gerenciar',
      'talentos.modelos_etapas.gerenciar',
      'talentos.vagas.gerenciar',
      'talentos.candidaturas.ver_todas',
      'talentos.candidaturas.avancar',
      'talentos.divulgacao.gerenciar',
    ],
    diretoria: [
      'talentos.cargos.gerenciar',
      'talentos.modelos_etapas.gerenciar',
      'talentos.vagas.gerenciar',
      'talentos.candidaturas.ver_todas',
      'talentos.candidaturas.avancar',
      'talentos.divulgacao.gerenciar',
    ],
    coordenacao_servico: ['talentos.candidaturas.avancar'],
  },
});
