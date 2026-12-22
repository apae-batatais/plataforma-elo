import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { candidatosDaVaga, vagaDaGestao } from '@/modulos/talentos/aplicacao/vagas';
import { EXPLICACAO_FAIXA } from '@/modulos/talentos/dominio/aderencia';
import { TIPO_FAIXA } from '@/modulos/talentos/telas/faixa';
import { Aviso } from '@/ui/aviso';
import { CabecalhoPagina, EstadoVazio, Etiqueta, Secao, tabela } from '@/ui/pagina';
import { entrarEmVagas } from '../../base';

export const metadata: Metadata = { title: 'Candidatos da vaga' };

export default async function CandidatosDaVaga({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { usuario, app, disponivel } = await entrarEmVagas();
  if (!disponivel) notFound();
  let dados: Awaited<ReturnType<typeof vagaDaGestao>>;
  try {
    dados = await vagaDaGestao(app.planilhas, usuario.autorizador, id);
  } catch {
    notFound();
  }
  const candidatos = await candidatosDaVaga(app.planilhas, usuario.autorizador, id);
  const { vaga } = dados;

  return (
    <div className="space-y-6">
      <CabecalhoPagina
        trilha={[{ rotulo: 'Início', href: '/' }, { rotulo: 'Talentos', href: '/talentos' }, { rotulo: 'Vagas e candidatos', href: '/talentos' }, { rotulo: vaga.titulo }]}
        titulo={vaga.titulo}
        descricao={`${vaga.cargo} · ${vaga.escopo} · ${vaga.situacao === 'aberta' ? 'Aberta' : 'Encerrada'}`}
      />
      <Secao titulo="Etapas desta vaga" id="t-etapas">
        <p className="text-sm">{dados.etapas.map((e) => e.nome).join(' → ')}</p>
      </Secao>
      <Aviso tipo="info" titulo="Como ler a aderência">
        Mostramos só a faixa, por característica: alta (até 1 ponto do nível do cargo), média (até 2) ou baixa. Nunca um número, e ela não decide sozinha. Candidatura é dado de quem não é funcionário: abrir esta página fica registrado.
      </Aviso>
      <Secao titulo={`Candidatos (${candidatos.length})`} id="t-candidatos">
        {candidatos.length === 0 ? (
          <EstadoVazio titulo="Ninguém se candidatou ainda">Quando alguém se candidatar, aparece aqui com a fase e a aderência.</EstadoVazio>
        ) : (
          <div className={tabela.moldura}>
            <table className={tabela.tabela}>
              <caption className="sr-only">Candidatos da vaga, com fase, situação e aderência por característica</caption>
              <thead className={tabela.cabeca}>
                <tr>
                  <th scope="col" className={tabela.th}>Candidato</th>
                  <th scope="col" className={tabela.th}>Fase</th>
                  <th scope="col" className={tabela.th}>Situação</th>
                  <th scope="col" className={tabela.th}>Aderência por característica</th>
                </tr>
              </thead>
              <tbody>
                {candidatos.map((c) => (
                  <tr key={c.candidaturaId} className={tabela.linha}>
                    <th scope="row" className={`${tabela.td} font-semibold`}>
                      <Link href={`/talentos/vagas/${id}/candidato/${c.candidaturaId}`} className="underline-offset-2 hover:underline">{c.nome}</Link>
                    </th>
                    <td className={tabela.td}>{c.etapa}{c.questionarioPendente && <span className="block text-xs text-texto-suave">Questionário ainda sem resposta</span>}</td>
                    <td className={tabela.td}><Etiqueta tipo={c.situacao === 'aprovado' ? 'sucesso' : c.situacao === 'em_andamento' ? 'info' : 'neutro'}>{c.situacaoRotulo}</Etiqueta></td>
                    <td className={tabela.td}>
                      {c.aderencia.length === 0 ? (
                        <span className="text-texto-suave">—</span>
                      ) : (
                        <ul className="space-y-1">
                          {c.aderencia.map((a) => (
                            <li key={a.caracteristica} className="flex flex-wrap items-center gap-2" title={EXPLICACAO_FAIXA[a.faixa]}>
                              <span>{a.caracteristica}:</span> <Etiqueta tipo={TIPO_FAIXA[a.faixa]}>{a.rotulo}</Etiqueta>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Secao>
    </div>
  );
}
