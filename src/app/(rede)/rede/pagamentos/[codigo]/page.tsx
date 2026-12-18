import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { assinaturasDaRede, historicoDePagamentos } from '@/nucleo/rede/assinatura';
import { NOME_DO_CICLO, NOME_DO_PLANO, type Ciclo, type Plano } from '@/nucleo/rede/planos';
import { painelDaRede } from '@/nucleo/rede/rede';
import { administradorDaRedeLogado } from '@/plataforma/sessao-rede';
import { FormularioConfirmado } from '@/ui/confirmar';
import { CabecalhoPagina, EstadoVazio, Etiqueta } from '@/ui/pagina';
import { TabelaDados } from '@/ui/tabela-dados';
import { acaoEstornarPagamento } from '../../acoes';
import { formatarValor } from '@/ui/formato';

export const metadata: Metadata = { title: 'Pagamentos' };

const dataBr = (d: string | null) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '—');
const reais = (c: number | null) => (c === null ? '—' : formatarValor(c / 100, 'moeda'));

export default async function Pagamentos({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const adm = await administradorDaRedeLogado();
  if (!adm) redirect('/rede/entrar');
  const { instituicoes } = await painelDaRede(adm.app.planilhas, adm.autorizador);
  const i = instituicoes.find((x) => x.codigo === codigo);
  if (!i) notFound();
  const assinatura = (await assinaturasDaRede(adm.app.planilhas, adm.autorizador)).get(codigo);
  const historico = await historicoDePagamentos(adm.app.planilhas, adm.autorizador, codigo);
  const ultimo = historico.find((h) => h.tipo === 'pagamento' && !h.estornado);
  return (
    <div className="space-y-6">
      <CabecalhoPagina
        trilha={[{ rotulo: 'Instituições', href: '/rede' }, { rotulo: i.nome }]}
        titulo={`Pagamentos de ${i.nome}`}
        descricao={
          assinatura
            ? `Plano ${NOME_DO_PLANO[assinatura.plano as Plano]}, ciclo ${NOME_DO_CICLO[assinatura.ciclo as Ciclo].toLowerCase()}. Vencimento atual: ${dataBr(assinatura.vencimento)}.`
            : 'Esta instituição não tem plano cadastrado (isenta).'
        }
        acoes={
          ultimo && (
            <FormularioConfirmado
              acao={acaoEstornarPagamento}
              campos={{ codigo }}
              rotulo="Estornar último pagamento"
              variante="secundario"
              pequeno
              titulo="Estornar o último pagamento?"
              mensagem={`O vencimento volta para ${ultimo.vencimentoAnterior ? dataBr(ultimo.vencimentoAnterior) : 'sem pagamento'}. Esta ação fica registrada; nada é apagado.`}
              confirmar="Estornar"
            />
          )
        }
      />
      {historico.length === 0 ? (
        <EstadoVazio titulo="Nenhum pagamento registrado">Marque o primeiro na lista de instituições para poder ativar a instituição.</EstadoVazio>
      ) : (
        <TabelaDados
          legenda="Histórico de pagamentos"
          colunas={[
            { chave: 'data', rotulo: 'Data' },
            { chave: 'tipo', rotulo: 'Tipo' },
            { chave: 'plano', rotulo: 'Plano e ciclo' },
            { chave: 'valor', rotulo: 'Valor' },
            { chave: 'antes', rotulo: 'Vencimento antes' },
            { chave: 'depois', rotulo: 'Vencimento depois' },
            { chave: 'quem', rotulo: 'Registrado por' },
          ]}
          linhas={historico.map((h) => ({
            id: h.id,
            valores: {
              data: dataBr(h.recebidoEm),
              tipo: h.tipo === 'estorno' ? 'Estorno' : h.estornado ? 'Pagamento estornado' : 'Pagamento',
              plano: `${NOME_DO_PLANO[h.plano as Plano] ?? h.plano} · ${NOME_DO_CICLO[h.ciclo as Ciclo] ?? h.ciclo}`,
              valor: reais(h.valorCentavos),
              antes: dataBr(h.vencimentoAnterior),
              depois: dataBr(h.novoVencimento),
              quem: h.registradoPor,
            },
            celulas: {
              tipo: <Etiqueta tipo={h.tipo === 'estorno' || h.estornado ? 'atencao' : 'sucesso'}>{h.tipo === 'estorno' ? 'Estorno' : h.estornado ? 'Pagamento estornado' : 'Pagamento'}</Etiqueta>,
            },
          }))}
        />
      )}
    </div>
  );
}
