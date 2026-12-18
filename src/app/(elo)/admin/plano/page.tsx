import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { appsLiberados, NOME_DO_APP, NOME_DO_CICLO, NOME_DO_PLANO } from '@/nucleo/rede/planos';
import type { SituacaoDoPagamento } from '@/nucleo/rede/assinatura';
import { configGeral } from '@/plataforma/instituicao';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { planoDaInstituicaoAtual } from '@/plataforma/rede';
import { usuarioLogado } from '@/plataforma/sessao';
import { CabecalhoPagina, Etiqueta, Secao } from '@/ui/pagina';

export const metadata: Metadata = { title: 'Plano' };

const PAGAMENTO: Record<SituacaoDoPagamento, { texto: string; tipo: 'sucesso' | 'atencao' | 'erro' | 'info' | 'neutro' }> = {
  em_dia: { texto: 'Em dia', tipo: 'sucesso' },
  vence_hoje: { texto: 'Vence hoje', tipo: 'atencao' },
  em_tolerancia: { texto: 'Em tolerância', tipo: 'atencao' },
  vencida: { texto: 'Vencida', tipo: 'erro' },
  isenta: { texto: 'Isenta', tipo: 'neutro' },
  sem_pagamento: { texto: 'Sem pagamento', tipo: 'info' },
};
const dataBr = (d: string | null) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '—');

/** Plano da própria instituição, só leitura: sem pagamentos nem valores (ADR-048). */
export default async function Plano() {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  if (usuario.estruturaPendente) redirect('/admin/estrutura');
  if (!usuario.autorizador.temPermissao('core.organizacao.gerenciar')) redirect('/');
  const { instituicao } = await obterAplicacao();
  const plano = await planoDaInstituicaoAtual(configGeral(), instituicao.codigo);
  const apps = plano ? appsLiberados(plano.plano, plano.complementos) : null;
  const situacao = PAGAMENTO[plano?.situacao ?? 'isenta'];

  return (
    <div className="max-w-3xl space-y-6">
      <CabecalhoPagina
        trilha={[{ rotulo: 'Início', href: '/' }, { rotulo: 'Administração' }, { rotulo: 'Plano' }]}
        titulo="Plano da instituição"
        descricao="Quais apps a instituição tem e até quando o plano vale. Só leitura."
      />
      <Secao titulo="Seu plano">
        {plano ? (
          <dl className="grid gap-4 p-5 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-texto-suave">Plano</dt>
              <dd className="font-semibold">{NOME_DO_PLANO[plano.plano]}</dd>
            </div>
            <div>
              <dt className="text-sm text-texto-suave">Ciclo</dt>
              <dd className="font-semibold">{NOME_DO_CICLO[plano.ciclo]}</dd>
            </div>
            <div>
              <dt className="text-sm text-texto-suave">Vencimento</dt>
              <dd className="font-semibold">{dataBr(plano.vencimento)}</dd>
            </div>
            <div>
              <dt className="text-sm text-texto-suave">Situação</dt>
              <dd>
                <Etiqueta tipo={situacao.tipo}>{situacao.texto}</Etiqueta>
              </dd>
            </div>
          </dl>
        ) : (
          <p className="p-5 text-texto-suave">Esta instituição não tem plano cadastrado: todos os apps estão liberados.</p>
        )}
      </Secao>
      <Secao titulo="Apps incluídos" descricao="O Núcleo (pessoas, acessos, auditoria e agenda) está sempre incluso.">
        {apps ? (
          <ul className="flex flex-wrap gap-2 p-5">
            {apps.map((a) => (
              <li key={a}>
                <Etiqueta tipo="info">{NOME_DO_APP[a] ?? a}</Etiqueta>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-5 text-texto-suave">Todos os apps do Elo.</p>
        )}
      </Secao>
      <p className="text-sm text-texto-suave">Para mudar de plano, fale com a Administração da rede.</p>
    </div>
  );
}
