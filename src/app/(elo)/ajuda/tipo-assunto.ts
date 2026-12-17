import type { ReactNode } from 'react';

/**
 * Assuntos da Ajuda: fonte única do passo a passo (ADR-040). A Ajuda mostra só os do perfil de quem
 * está vendo; o manual completo (`/ajuda/manual`) mostra todos, cada um com "Para: <perfis>".
 */
export interface Assunto {
  id: string;
  titulo: string;
  resumo: string;
  conteudo: ReactNode;
  atalhos?: { rotulo: string; href: string }[];
  /** Permissões (qualquer uma) que dão acesso à tela; vazio = vale para todos os perfis. */
  permissoes?: string[];
  /** Só do manual completo e da página da Rede; nunca da Ajuda de uma instituição (proposta #383). */
  somenteRede?: boolean;
}
