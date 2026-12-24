/**
 * Pendências da tela principal: o que precisa da atenção da pessoa, conforme o perfil dela.
 * Só lê, sempre pelos casos de uso dos apps (que passam pelo Autorizador). Falha ao ler um app não derruba
 * os outros: o nome do app vai em `falhas` para a tela avisar (ADR-055).
 */
import { contadoresComunicacao } from '@/modulos/comunicacao/aplicacao/pedidos';
import { pendenciasDaPessoa as pendenciasConhecimento } from '@/modulos/conhecimento/aplicacao/publicacoes';
import { resumoFolha } from '@/modulos/orcamento/aplicacao/folha';
import { contadoresRequisicoes } from '@/modulos/requisicoes/aplicacao/requisicoes';
import { candidaturasEsperandoDecisao } from '@/modulos/talentos/aplicacao/vagas';
import { painelDeAcessos } from '@/nucleo/acesso/gestao';
import type { Autorizador } from '@/nucleo/acesso/autorizador';
import type { Dados } from '@/nucleo/dados/tabela';
import { situacaoDaEstrutura } from './estrutura';

export interface Pendencia {
  /** Id do app de origem; sem app, é da plataforma. */
  app?: string;
  texto: string;
  detalhe: string;
  href: string;
  acao: string;
}

export interface PendenciasDaPessoa {
  pendencias: Pendencia[];
  /** Nomes dos apps que não puderam ser lidos agora. */
  falhas: string[];
}

const n = (x: number, um: string, varios: string) => `${x} ${x === 1 ? um : varios}`;

export async function lerPendenciasDaPessoa(
  p: Dados,
  a: Autorizador,
  opcoes: { semPerfil: boolean; fora: ReadonlySet<string> },
): Promise<PendenciasDaPessoa> {
  const todas: Pendencia[] = [];
  const falhas: string[] = [];
  const tentar = async (nome: string, f: () => Promise<void>) => {
    try {
      await f();
    } catch {
      falhas.push(nome);
    }
  };

  if (opcoes.semPerfil) {
    todas.push({ texto: 'Você ainda não tem perfil de acesso.', detalhe: 'Peça à administração da plataforma para atribuir o seu perfil.', href: '/', acao: '' });
  }
  if (a.temPermissao('orcamento.folha.editar')) {
    await tentar('Orçamento', async () => {
      const r = await resumoFolha(p, a);
      const q = (r.alertas?.semRateio ?? 0) + (r.alertas?.foraDe100 ?? 0);
      if (q > 0) {
        todas.push({
          app: 'orcamento',
          texto: `${q} ${q === 1 ? 'funcionário está' : 'funcionários estão'} sem lotação válida`,
          detalhe: 'O custo deles não aparece em nenhum serviço no resumo por serviço.',
          href: '/orcamento/lotacao?atalho=pendentes',
          acao: 'Corrigir lotação',
        });
      }
    });
  }
  if (a.temPermissaoAlgumEscopo('requisicoes.acessar')) {
    await tentar('Requisições', async () => {
      const c = await contadoresRequisicoes(p, a);
      const itens: [number, string, string, string, string, string][] = [
        [c.aprovar, 'requisição espera a sua aprovação', 'requisições esperam a sua aprovação', 'Aprove, devolva para ajuste ou recuse.', '/requisicoes/aprovar', 'Ver requisições'],
        [c.espacosDecidir, 'reserva de espaço espera a sua decisão', 'reservas de espaço esperam a sua decisão', 'Veja o conflito de horário e aprove, devolva ou recuse.', '/requisicoes/espacos', 'Decidir'],
        [c.veiculosDecidir, 'pedido de veículo espera a sua decisão', 'pedidos de veículo esperam a sua decisão', 'Veja o conflito de horário e aprove, devolva ou recuse.', '/requisicoes/veiculos/pedidos', 'Decidir'],
        [c.veiculosUsar, 'veículo para confirmar o uso', 'veículos para confirmar o uso', 'A saída já passou: diga como foi o uso e informe a quilometragem.', '/requisicoes/veiculos/pedidos', 'Confirmar uso'],
        [c.espacosFechar, 'reserva para registrar o uso', 'reservas para registrar o uso', 'A hora de fim já passou: diga se o espaço foi usado sem ou com problema.', '/requisicoes/espacos', 'Registrar uso'],
        [c.atender, 'requisição está na fila do seu setor', 'requisições estão na fila do seu setor', 'Aprovadas, esperando atendimento.', '/requisicoes/atender', 'Atender'],
        [c.devolvidas, 'requisição sua foi devolvida para ajuste', 'requisições suas foram devolvidas para ajuste', 'Veja o que a coordenação pediu e reenvie.', '/requisicoes', 'Ajustar'],
      ];
      for (const [q, um, varios, detalhe, href, acao] of itens) if (q > 0) todas.push({ app: 'requisicoes', texto: n(q, um, varios), detalhe, href, acao });
    });
  }
  if (a.temPermissaoAlgumEscopo('comunicacao.acessar')) {
    await tentar('Comunicação', async () => {
      const c = await contadoresComunicacao(p, a);
      const itens: [number, string, string, string, string, string][] = [
        [c.devolvidos, 'pedido seu foi devolvido para você ajustar', 'pedidos seus foram devolvidos para você ajustar', 'Veja o que a Comunicação pediu e reenvie.', '/comunicacao', 'Ajustar'],
        [c.revisar, 'pedido aguarda revisão', 'pedidos aguardam revisão', 'Comece a revisão, devolva ou envie para aprovação.', '/comunicacao/pedidos?fila=revisar', 'Revisar'],
        [c.urgentes, 'pedido urgente na revisão', 'pedidos urgentes na revisão', 'Pedidos feitos fora da antecedência mínima.', '/comunicacao/pedidos?fila=revisar', 'Ver urgentes'],
        [c.publicarHoje, 'pedido para publicar hoje', 'pedidos para publicar hoje', 'Já estão agendados para hoje.', '/comunicacao/pedidos?fila=agendados', 'Ver agendados'],
        [c.enviosFalharam, 'e-mail não saiu', 'e-mails não saíram', 'O envio automático falhou. Tente de novo ou envie à mão.', '/comunicacao/pedidos?fila=agendados', 'Ver agendados'],
        [c.aprovar, 'pedido aguarda a sua aprovação', 'pedidos aguardam a sua aprovação', 'Aprove, peça ajustes ou recuse.', '/comunicacao/pedidos?fila=aprovar', 'Aprovar'],
      ];
      for (const [q, um, varios, detalhe, href, acao] of itens) if (q > 0) todas.push({ app: 'comunicacao', texto: n(q, um, varios), detalhe, href, acao });
    });
  }
  if (a.temPermissaoAlgumEscopo('conhecimento.ler')) {
    await tentar('Base de Conhecimento', async () => {
      const c = await pendenciasConhecimento(p, a);
      if (c.total > 0) {
        todas.push({
          app: 'conhecimento',
          texto: `${c.total} ${c.total === 1 ? 'documento aguarda' : 'documentos aguardam'} a sua ciência ou teste`,
          detalhe: c.vencidas > 0 ? `${c.vencidas} ${c.vencidas === 1 ? 'está vencido' : 'estão vencidos'}, com mais de 15 dias sem ciência.` : 'Leia, faça o teste quando houver e confirme que está de acordo.',
          href: c.total === 1 ? `/conhecimento/${c.itens[0].id}` : '/conhecimento/meus-documentos',
          acao: 'Ler e dar ciência',
        });
      }
    });
  }
  if (a.temPermissao('talentos.vagas.gerenciar') || a.temPermissao('talentos.candidaturas.ver_todas') || a.temPermissaoAlgumEscopo('talentos.candidaturas.avancar')) {
    await tentar('Banco de Talentos', async () => {
      const q = await candidaturasEsperandoDecisao(p, a);
      if (q > 0) {
        todas.push({ app: 'talentos', texto: `${q} ${q === 1 ? 'candidatura espera' : 'candidaturas esperam'} decisão`, detalhe: 'Avance de etapa, aprove ou reprove.', href: '/talentos', acao: 'Ver vagas' });
      }
    });
  }
  if (a.temPermissao('core.organizacao.gerenciar')) {
    const est = await situacaoDaEstrutura();
    if (est?.desatualizada) {
      todas.push({
        texto: 'Há uma atualização do Elo esperando "Aplicar atualização"',
        detalhe: 'Até lá, perfis e permissões novos não valem e alguns itens do menu podem não aparecer para a equipe.',
        href: '/admin/estrutura',
        acao: 'Aplicar atualização',
      });
    }
  }
  if (a.temPermissao('core.acessos.ler')) {
    const painel = await painelDeAcessos(p, a);
    const semPerfil = painel.usuarios.filter((u) => u.ativo && !u.atribuicoes.some((x) => x.vigente)).length;
    if (semPerfil > 0) {
      todas.push({
        texto: `${semPerfil} ${semPerfil === 1 ? 'pessoa tem' : 'pessoas têm'} acesso, mas nenhum perfil`,
        detalhe: 'Elas entram na plataforma, mas não veem nenhum app.',
        href: '/admin/acessos',
        acao: 'Atribuir perfis',
      });
    }
  }
  // App fora do plano não aparece nem nas pendências (ADR-048).
  return { pendencias: todas.filter((x) => !x.app || !opcoes.fora.has(x.app)), falhas };
}
