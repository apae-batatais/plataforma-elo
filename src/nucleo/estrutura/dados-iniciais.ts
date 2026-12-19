/**
 * Configuração inicial (não são dados de pessoas): unidades, áreas, perfis e
 * as permissões do Núcleo. Gravada por "Aplicar atualização" só em abas vazias.
 */
/**
 * Unidades de uma instituição nova quando o cadastro dela não diz quais são.
 * Nada de uma instituição específica fica no código (ADR-012): as unidades de
 * cada instituição vêm do cadastro dela.
 */
export const UNIDADES_PADRAO: readonly { codigo: string; nome: string }[] = [{ codigo: 'sede', nome: 'Sede' }];

export const AREAS_INICIAIS = [
  { codigo: 'saude', nome: 'Saúde' },
  { codigo: 'educacao', nome: 'Educação' },
  { codigo: 'assistencia_social', nome: 'Assistência Social' },
  { codigo: 'administrativo', nome: 'Administrativo' },
  { codigo: 'mobilizacao', nome: 'Mobilização' },
  { codigo: 'projetos_intersetoriais', nome: 'Projetos Intersetoriais' },
  { codigo: 'comunicacao', nome: 'Comunicação' },
];

export const PERFIS_INICIAIS = [
  { codigo: 'administrador_plataforma', nome: 'Administrador da plataforma', descricao: 'Configura organização, usuários e perfis. Não vê atendidos.' },
  { codigo: 'diretoria', nome: 'Diretoria', descricao: 'Vê todas as pessoas e a auditoria; aprova.' },
  { codigo: 'financeiro', nome: 'Financeiro', descricao: 'Opera o Orçamento e a Folha.' },
  { codigo: 'coordenacao_servico', nome: 'Coordenação de serviço', descricao: 'Gerencia atendidos do seu escopo.' },
  { codigo: 'tecnico_avaliador', nome: 'Técnico avaliador', descricao: 'Vê atendidos do seu escopo e aplica avaliações.' },
  { codigo: 'leitura', nome: 'Leitura', descricao: 'Vê apenas painéis agregados.' },
  { codigo: 'funcionario', nome: 'Funcionário', descricao: 'Perfil básico de quem trabalha na instituição: faz requisições e acompanha as suas.' },
];

export const PERMISSOES_INICIAIS: { perfil: string; permissao: string }[] = [
  { perfil: 'administrador_plataforma', permissao: 'core.organizacao.gerenciar' },
  // Níveis dos cadastros do Núcleo e edição de perfis (ADR-049).
  ...['servicos', 'areas', 'unidades', 'acessos'].flatMap((c) => ['ler', 'escrever', 'excluir'].map((n) => ({ perfil: 'administrador_plataforma', permissao: `core.${c}.${n}` }))),
  { perfil: 'administrador_plataforma', permissao: 'core.perfis.gerenciar' },
  { perfil: 'administrador_plataforma', permissao: 'core.auditoria.ver' },
  { perfil: 'administrador_plataforma', permissao: 'core.feriados.gerenciar' },
  // Conferir a conexão com o banco da instituição (ADR-042): só a Administração da plataforma.
  { perfil: 'administrador_plataforma', permissao: 'core.banco.conferir' },
  { perfil: 'diretoria', permissao: 'core.pessoas.ler' },
  { perfil: 'diretoria', permissao: 'core.pessoas.escrever' },
  { perfil: 'diretoria', permissao: 'core.pessoas.excluir' },
  { perfil: 'diretoria', permissao: 'core.vinculos.editar' },
  { perfil: 'diretoria', permissao: 'core.auditoria.ver' },
  { perfil: 'diretoria', permissao: 'core.dpo.gerenciar' },
  { perfil: 'coordenacao_servico', permissao: 'core.pessoas.ler' },
  { perfil: 'coordenacao_servico', permissao: 'core.pessoas.escrever' },
  { perfil: 'coordenacao_servico', permissao: 'core.pessoas.excluir' },
  { perfil: 'coordenacao_servico', permissao: 'core.vinculos.editar' },
  { perfil: 'tecnico_avaliador', permissao: 'core.pessoas.ler' },
  // Ficha do serviço (ligações entre apps): global para quem acompanha tudo, no escopo para quem coordena ou avalia.
  { perfil: 'diretoria', permissao: 'plataforma.servicos.ver' },
  { perfil: 'financeiro', permissao: 'plataforma.servicos.ver' },
  { perfil: 'leitura', permissao: 'plataforma.servicos.ver' },
  { perfil: 'coordenacao_servico', permissao: 'plataforma.servicos.ver' },
  { perfil: 'tecnico_avaliador', permissao: 'plataforma.servicos.ver' },
  // Painel de indicadores (ADR-025): só a Diretoria.
  { perfil: 'diretoria', permissao: 'plataforma.indicadores.ver' },
  // Talentos, T2 (cargos, características e perguntas do fit cultural): RH/DP e Diretoria.
  { perfil: 'departamento_pessoal', permissao: 'talentos.cargos.gerenciar' },
  { perfil: 'diretoria', permissao: 'talentos.cargos.gerenciar' },
  // Talentos, T3 (modelos de etapas, vagas e candidaturas): RH/DP e Diretoria em tudo; coordenação só avança no próprio escopo.
  ...['modelos_etapas.gerenciar', 'vagas.gerenciar', 'candidaturas.ver_todas', 'candidaturas.avancar'].flatMap((p) => [
    { perfil: 'departamento_pessoal', permissao: `talentos.${p}` },
    { perfil: 'diretoria', permissao: `talentos.${p}` },
  ]),
  { perfil: 'coordenacao_servico', permissao: 'talentos.candidaturas.avancar' },
  // Talentos, divulgação pública (#380): texto e imagens da página /talentos.
  { perfil: 'departamento_pessoal', permissao: 'talentos.divulgacao.gerenciar' },
  { perfil: 'diretoria', permissao: 'talentos.divulgacao.gerenciar' },
];
