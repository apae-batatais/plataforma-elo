import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { detalheDaCandidatura } from '@/modulos/talentos/aplicacao/vagas';
import { EXPLICACAO_FAIXA } from '@/modulos/talentos/dominio/aderencia';
import { ROTULO_NIVEL, ROTULO_SITUACAO, type NIVEIS, type SITUACOES_FORMACAO } from '@/modulos/talentos/dominio/regras';
import { TIPO_FAIXA } from '@/modulos/talentos/telas/faixa';
import { FormularioComErro } from '@/ui/formulario-com-erro';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { Campo, estiloEntrada } from '@/ui/campo';
import { FormularioConfirmado } from '@/ui/confirmar';
import { CabecalhoPagina, Etiqueta, Secao } from '@/ui/pagina';
import { acaoMoverCandidatura } from '../../../../acoes';
import { entrarEmVagas } from '../../../../base';

export const metadata: Metadata = { title: 'Candidato' };

const periodo = (i: string, f: string) => [i && new Date(i).toLocaleDateString('pt-BR', { timeZone: 'UTC' }), f ? new Date(f).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : i ? 'atual' : ''].filter(Boolean).join(' a ');
const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });

export default async function Candidato({ params }: { params: Promise<{ id: string; candidaturaId: string }> }) {
  const { id, candidaturaId } = await params;
  const { usuario, app, disponivel } = await entrarEmVagas();
  if (!disponivel) notFound();
  let d: Awaited<ReturnType<typeof detalheDaCandidatura>>;
  try {
    d = await detalheDaCandidatura(app.planilhas, usuario.autorizador, candidaturaId);
  } catch {
    notFound();
  }
  if (d.vagaId !== id) notFound();
  const primeira = d.etapaOrdem === 0;
  const ultima = d.etapaOrdem === d.etapas.length - 1;
  const campos = { id: d.candidaturaId, versao: d.versao, vaga_id: d.vagaId };

  return (
    <div className="space-y-6">
      <CabecalhoPagina
        trilha={[{ rotulo: 'Início', href: '/' }, { rotulo: 'Talentos', href: '/talentos' }, { rotulo: 'Vagas e candidatos', href: '/talentos' }, { rotulo: d.vagaTitulo, href: `/talentos/vagas/${d.vagaId}` }, { rotulo: d.nome }]}
        titulo={d.nome}
        descricao={`${d.vagaTitulo} · Fase: ${d.etapa} · ${d.situacaoRotulo}${d.email ? ` · ${d.email}` : ''}`}
      />

      {d.podeAvancar && (
        <Secao titulo="Mover candidatura" id="t-mover">
          <div className="space-y-3">
            {d.questionarioPendente && primeira && <p className="text-sm text-texto-suave">A pessoa ainda não respondeu o questionário; só depois disso a candidatura avança.</p>}
            <p className="text-sm text-texto-suave">Etapas: {d.etapas.map((e) => (e.ordem === d.etapaOrdem ? `[${e.nome}]` : e.nome)).join(' → ')}</p>
            <div className="flex flex-wrap items-start gap-2">
              {!ultima && (
                <FormularioComErro acao={acaoMoverCandidatura} className="flex flex-wrap items-end gap-2">
                  {Object.entries(campos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
                  <input type="hidden" name="movimento" value="avancar" />
                  <Campo rotulo="Observação" dica="Opcional."><input name="motivo" maxLength={300} className={`${estiloEntrada} w-64 max-w-full`} /></Campo>
                  <BotaoEnviar enviando="Avançando…">Avançar etapa</BotaoEnviar>
                </FormularioComErro>
              )}
              {!primeira && (
                <FormularioComErro acao={acaoMoverCandidatura} className="flex flex-wrap items-end gap-2">
                  {Object.entries(campos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
                  <input type="hidden" name="movimento" value="voltar" />
                  <BotaoEnviar variante="secundario" enviando="Voltando…">Voltar etapa</BotaoEnviar>
                </FormularioComErro>
              )}
              {!primeira && (
                <>
                  <FormularioConfirmado acao={acaoMoverCandidatura} campos={{ ...campos, movimento: 'aprovado' }} rotulo="Aprovar" perigoso={false} variante="secundario" titulo={`Aprovar ${d.nome}?`} mensagem="A candidatura fica como aprovada e não muda mais de fase." confirmar="Aprovar" />
                  <FormularioConfirmado acao={acaoMoverCandidatura} campos={{ ...campos, movimento: 'reprovado' }} rotulo="Não seguir com a candidatura" titulo={`Encerrar a candidatura de ${d.nome}?`} mensagem="A candidatura fica encerrada, sem seguir no processo, e não muda mais de fase. O histórico continua guardado." confirmar="Encerrar candidatura">
                    <Campo rotulo="Motivo" dica="Opcional. Fica no histórico, visível só para quem acompanha a vaga."><input name="motivo" maxLength={300} className={estiloEntrada} /></Campo>
                  </FormularioConfirmado>
                </>
              )}
            </div>
          </div>
        </Secao>
      )}

      <Secao titulo="Aderência ao cargo" id="t-aderencia">
        {d.aderencia.length === 0 ? (
          <p className="text-sm text-texto-suave">{d.questionarioPendente ? 'Aparece depois que a pessoa responder o questionário.' : 'Sem aderência calculada.'}</p>
        ) : (
          <ul className="space-y-2">
            {d.aderencia.map((a) => (
              <li key={a.caracteristica} className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{a.caracteristica}</span> <Etiqueta tipo={TIPO_FAIXA[a.faixa]}>{a.rotulo}</Etiqueta>
                <span className="text-sm text-texto-suave">{EXPLICACAO_FAIXA[a.faixa]}</span>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao titulo="Currículo" id="t-curriculo">
        {!d.curriculo && d.formacoes.length === 0 && d.experiencias.length === 0 ? (
          <p className="text-sm text-texto-suave">A pessoa ainda não preencheu o currículo.</p>
        ) : (
          <div className="space-y-4 text-sm">
            {d.curriculo && (
              <dl className="grid gap-1 sm:grid-cols-[10rem_1fr]">
                <dt className="text-texto-suave">Cidade</dt><dd>{d.curriculo.cidade || '—'}</dd>
                <dt className="text-texto-suave">Telefone</dt><dd>{d.curriculo.telefone || '—'}</dd>
                <dt className="text-texto-suave">Resumo</dt><dd>{d.curriculo.resumo || '—'}</dd>
              </dl>
            )}
            <div>
              <h3 className="font-semibold">Formação acadêmica</h3>
              {d.formacoes.length === 0 ? <p className="text-texto-suave">Nenhuma informada.</p> : (
                <ul className="mt-1 space-y-1">
                  {d.formacoes.map((f, i) => <li key={i}>{f.curso || 'Curso não informado'} · {f.instituicaoEnsino || '—'} · {ROTULO_NIVEL[f.nivel as (typeof NIVEIS)[number]]} · {ROTULO_SITUACAO[f.situacao as (typeof SITUACOES_FORMACAO)[number]]} {periodo(f.inicio, f.fim) && `· ${periodo(f.inicio, f.fim)}`}</li>)}
                </ul>
              )}
            </div>
            <div>
              <h3 className="font-semibold">Experiência profissional</h3>
              {d.experiencias.length === 0 ? <p className="text-texto-suave">Nenhuma informada.</p> : (
                <ul className="mt-1 space-y-2">
                  {d.experiencias.map((x, i) => (
                    <li key={i}>
                      {x.cargo || 'Cargo não informado'} · {x.empresa || '—'} {periodo(x.inicio, x.fim) && `· ${periodo(x.inicio, x.fim)}`}
                      {x.atividades && <span className="block text-texto-suave">{x.atividades}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {d.arquivo && <p>Currículo enviado: {d.arquivo.nome} ({quando(d.arquivo.enviadoEm)}).</p>}
          </div>
        )}
      </Secao>

      <Secao titulo="Histórico de etapas" id="t-historico">
        <ol className="space-y-2 text-sm">
          {d.historico.map((h, i) => (
            <li key={i}>
              <strong>{h.etapa}</strong> · entrou em {quando(h.entrouEm)}{h.saiuEm ? `, saiu em ${quando(h.saiuEm)}` : ' (etapa atual)'}
              <span className="block text-texto-suave">Por {h.movidoPor}{h.motivo ? ` · ${h.motivo}` : ''}</span>
            </li>
          ))}
        </ol>
      </Secao>
    </div>
  );
}
