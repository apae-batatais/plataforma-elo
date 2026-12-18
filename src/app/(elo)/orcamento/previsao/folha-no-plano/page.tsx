import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { lerFolhaNoPlano } from '@/modulos/orcamento/aplicacao/folha-no-plano';
import { FormularioFolhaNoPlano } from '@/modulos/orcamento/telas/formulario-folha-no-plano';
import { reais } from '@/modulos/orcamento/telas/formato';
import { Exercicios } from '@/modulos/orcamento/dados/tabelas';
import { lerTabela } from '@/nucleo/dados/tabela';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { usuarioLogado } from '@/plataforma/sessao';
import { Aviso } from '@/ui/aviso';
import { LinkBotao } from '@/ui/botao';
import { FormularioConfirmado } from '@/ui/confirmar';
import { CabecalhoPagina, EstadoVazio } from '@/ui/pagina';
import { SeletorAno } from '@/ui/seletor-ano';
import { acaoSalvarFolhaNoPlano, acaoVoltarFolhaAutomatica } from '../acoes';

export const metadata: Metadata = { title: 'Folha no plano de contas' };

export default async function FolhaNoPlanoPagina({ searchParams }: { searchParams: Promise<{ ano?: string; ok?: string; erro?: string }> }) {
  const q = await searchParams;
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  if (!usuario.autorizador.temPermissao('orcamento.previsao.editar')) redirect('/');
  const app = await obterAplicacao();
  const exercicios = (await lerTabela(app.planilhas, Exercicios)).ativos().map((e) => e.ano);
  const anos = [...new Set(exercicios)].sort();
  const ano = Number(q.ano) || anos.at(-1) || new Date().getFullYear();
  const l = await lerFolhaNoPlano(app.planilhas, usuario.autorizador, ano);
  const nomeGrupo = l.grupos.find((g) => g.id === l.escolha.grupoId)?.nome;
  const nomeItem = l.itens.find((i) => i.id === l.escolha.itemId)?.nome;
  const onde = nomeGrupo ? `${nomeGrupo}${nomeItem ? ` › ${nomeItem}` : ''}` : 'a linha "Folha de pagamento (automática)"';
  return (
    <div className="space-y-4">
      <CabecalhoPagina
        trilha={[{ rotulo: 'Início', href: '/' }, { rotulo: 'Orçamento', href: '/orcamento/previsao' }, { rotulo: 'Folha no plano de contas' }]}
        titulo="Folha no plano de contas"
        descricao="Escolha em que Grupo de Contas (e Item) a folha prevista aparece nos painéis de execução, para ficar ao lado do salário lançado. Só muda onde o valor aparece, nunca o valor."
        acoes={anos.length > 0 ? <SeletorAno anos={anos} atual={ano} href={(a) => `/orcamento/previsao/folha-no-plano?ano=${a}`} /> : undefined}
      />
      {q.ok && <Aviso tipo="sucesso">{q.ok}</Aviso>}
      {q.erro && <Aviso tipo="erro">{q.erro}</Aviso>}
      {l.grupos.length === 0 ? (
        <EstadoVazio titulo="Cadastre um Grupo de Contas primeiro" acao={<LinkBotao href="/orcamento/previsao/grupos">Ir para Grupos de contas</LinkBotao>}>
          A folha prevista precisa de um Grupo para aparecer ao lado do salário.
        </EstadoVazio>
      ) : (
        <>
          <p>
            A folha prevista de {ano} aparece hoje em: <strong>{onde}</strong>.
            {l.herdadaDe !== null && ` Vale a escolha de ${l.herdadaDe} até você escolher para ${ano}.`}
          </p>
          <p className="text-sm text-texto-suave">
            {l.previstoAnual !== null
              ? `Previsto anual da folha em ${ano}: ${reais(l.previstoAnual)} (o mesmo da Previsão do ano).`
              : `A folha cadastrada é de ${l.anoDaFolha}: o previsto da folha entra só em ${l.anoDaFolha}.`}
          </p>
          <FormularioFolhaNoPlano
            key={`${ano}-${l.escolha.linhaId ?? 'x'}-${l.escolha.grupoId ?? ''}`}
            acao={acaoSalvarFolhaNoPlano}
            ano={ano}
            grupos={l.grupos}
            itens={l.itens}
            grupoInicial={l.escolha.grupoId ?? ''}
            itemInicial={l.escolha.itemId ?? ''}
            linhaLida={l.escolha.linhaId ?? ''}
          />
          {l.escolha.grupoId && (
            <FormularioConfirmado
              acao={acaoVoltarFolhaAutomatica}
              campos={{ ano, linha_lida: l.escolha.linhaId ?? '' }}
              rotulo="Voltar à linha automática"
              titulo="Voltar à linha automática"
              mensagem={'A folha prevista volta para a linha "Folha de pagamento (automática)". Você pode escolher o Grupo de novo quando quiser.'}
              confirmar="Voltar à linha automática"
              variante="secundario"
              perigoso={false}
            />
          )}
        </>
      )}
    </div>
  );
}
