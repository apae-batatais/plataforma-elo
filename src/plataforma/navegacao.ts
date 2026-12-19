/**
 * Monta a navegação da barra lateral a partir das permissões do usuário:
 * só aparece o que a pessoa pode abrir.
 */
import type { Autorizador } from '@/nucleo/acesso/autorizador';
import { menuDoUsuario } from '@/nucleo/modulos/registro';
import type { GrupoNavegacao } from '@/ui/casca';
import { agruparPorFamilia } from './familias';
import { iconeDoApp } from './icones-dos-apps';
import { MODULOS } from './registro-modulos';

export function navegacaoDoUsuario(
  autorizador: Autorizador,
  estruturaPendente: boolean,
  opcoes: {
    estruturaDesatualizada?: boolean;
    alertasApps?: Record<string, string>;
    /** Com a Rede (ADR-018), só a Administração da rede prepara a estrutura: a tela sai do menu. */
    comRede?: boolean;
    /** Apps fora do plano da instituição (ADR-048): não entram no menu. */
    desligados?: ReadonlySet<string>;
  } = {},
): GrupoNavegacao[] {
  const grupos: GrupoNavegacao[] = [];
  if (!estruturaPendente) {
    const apps = menuDoUsuario(MODULOS.filter((m) => !opcoes.desligados?.has(m.id)), autorizador.permissoes());
    grupos.push({
      itens: [
        { rotulo: 'Início', href: '/', icone: 'inicio' },
        { rotulo: 'Agenda', href: '/agenda', icone: 'agenda' },
        // Quem não pode ver pessoas (ex.: Funcionário) veria uma lista vazia.
        ...(autorizador.temPermissaoAlgumEscopo('core.pessoas.ler') ? [{ rotulo: 'Pessoas', href: '/nucleo/pessoas', icone: 'pessoas' as const }] : []),
        ...(autorizador.temPermissao('plataforma.indicadores.ver') ? [{ rotulo: 'Indicadores', href: '/indicadores', icone: 'indicadores' as const }] : []),
        // Ficha do serviço (ligações entre apps). "Fichas de serviço" evita confundir com o cadastro, em Administração.
        ...(autorizador.temPermissaoAlgumEscopo('plataforma.servicos.ver') ? [{ rotulo: 'Fichas de serviço', href: '/servicos', icone: 'servicos' as const }] : []),
      ],
    });
    if (apps.length) {
      grupos.push({
        titulo: 'Apps',
        itens: agruparPorFamilia(apps).map((g) => {
          const doApp = (a: (typeof apps)[number]) => ({
            rotulo: a.nome,
            href: a.rota,
            icone: iconeDoApp(a.id),
            alerta: opcoes.alertasApps?.[a.rota],
            filhos: a.itens.map((i) => ({ rotulo: i.rotulo, href: i.href, secao: i.secao })),
          });
          if (g.tipo === 'app') return doApp(g.app);
          const filhosApps = g.apps.map(doApp);
          return {
            rotulo: g.familia.nome,
            // Menu recolhido: o ícone leva à primeira tela do primeiro app visível.
            href: filhosApps[0].filhos[0]?.href ?? filhosApps[0].href,
            icone: g.familia.icone,
            apps: filhosApps,
          };
        }),
      });
    }
  }
  const admin: GrupoNavegacao['itens'] = [];
  if (!estruturaPendente && autorizador.temPermissao('core.acessos.ler')) admin.push({ rotulo: 'Acessos', href: '/admin/acessos', icone: 'acessos' });
  if (!estruturaPendente && autorizador.temPermissao('core.perfis.gerenciar')) admin.push({ rotulo: 'Perfis de acesso', href: '/admin/perfis', icone: 'acessos' });
  if (!estruturaPendente && autorizador.temPermissao('core.areas.ler')) admin.push({ rotulo: 'Áreas', href: '/admin/areas', icone: 'areas' });
  if (!estruturaPendente && autorizador.temPermissao('core.servicos.ler')) admin.push({ rotulo: 'Serviços', href: '/admin/servicos', icone: 'servicos' });
  if (!estruturaPendente && autorizador.temPermissao('core.feriados.gerenciar')) admin.push({ rotulo: 'Feriados', href: '/admin/feriados', icone: 'agenda' });
  if (!estruturaPendente && !opcoes.desligados?.has('talentos') && autorizador.temPermissao('talentos.cargos.gerenciar')) admin.push({ rotulo: 'Cargos', href: '/admin/cargos', icone: 'pessoas' });
  if (!estruturaPendente && !opcoes.desligados?.has('talentos') && autorizador.temPermissao('talentos.modelos_etapas.gerenciar')) admin.push({ rotulo: 'Modelos de etapas', href: '/admin/modelos-etapas', icone: 'pessoas' });
  if (!estruturaPendente && !opcoes.desligados?.has('talentos') && (autorizador.temPermissao('talentos.vagas.gerenciar') || autorizador.temPermissao('talentos.candidaturas.ver_todas') || autorizador.temPermissaoAlgumEscopo('talentos.candidaturas.avancar')))
    admin.push({ rotulo: 'Vagas e candidatos', href: '/admin/vagas', icone: 'pessoas' });
  if (!estruturaPendente && !opcoes.desligados?.has('talentos') && autorizador.temPermissao('talentos.divulgacao.gerenciar')) admin.push({ rotulo: 'Divulgação do Talentos', href: '/admin/divulgacao', icone: 'divulgacao' });
  if (!estruturaPendente && autorizador.temPermissao('core.dpo.gerenciar')) admin.push({ rotulo: 'Encarregado de dados', href: '/admin/encarregado', icone: 'acessos' });
  if (!estruturaPendente && autorizador.temPermissao('core.banco.conferir')) admin.push({ rotulo: 'Conexão com o banco', href: '/admin/banco', icone: 'planilhas' });
  if (opcoes.comRede && !estruturaPendente && autorizador.temPermissao('core.organizacao.gerenciar')) admin.push({ rotulo: 'Plano', href: '/admin/plano', icone: 'planilhas' });
  if (!opcoes.comRede && autorizador.temPermissao('core.organizacao.gerenciar'))
    admin.push({
      rotulo: 'Atualização do Elo',
      href: '/admin/estrutura',
      icone: 'planilhas',
      alerta: opcoes.estruturaDesatualizada ? 'Atualizar' : undefined,
    });
  if (admin.length) grupos.push({ titulo: 'Administração', itens: admin });
  if (!estruturaPendente) grupos.push({ titulo: 'Suporte', itens: [{ rotulo: 'Ajuda', href: '/ajuda', icone: 'ajuda' }] });
  return grupos;
}
