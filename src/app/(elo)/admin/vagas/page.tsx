import type { Metadata } from 'next';
import Link from 'next/link';
import { listarVagas, opcoesParaAbrirVaga } from '@/modulos/talentos/aplicacao/vagas';
import { FormularioComErro } from '@/ui/formulario-com-erro';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { Campo, estiloEntrada } from '@/ui/campo';
import { FormularioConfirmado } from '@/ui/confirmar';
import { CabecalhoPagina, EstadoVazio, Etiqueta, Secao } from '@/ui/pagina';
import { acaoAbrirVaga, acaoEncerrarVaga } from './acoes';
import { entrarEmVagas } from './base';

export const metadata: Metadata = { title: 'Vagas e candidatos' };

export default async function Vagas() {
  const { usuario, app, disponivel, podeGerenciar } = await entrarEmVagas();
  const trilha = [{ rotulo: 'Início', href: '/' }, { rotulo: 'Administração' }, { rotulo: 'Vagas e candidatos' }];
  if (!disponivel)
    return (
      <div className="space-y-6">
        <CabecalhoPagina trilha={trilha} titulo="Vagas e candidatos" />
        <EstadoVazio titulo="O banco de talentos ainda não está disponível">As vagas aparecem quando a instituição tiver o banco de dados criado. Fale com a administração da plataforma.</EstadoVazio>
      </div>
    );
  const vagas = await listarVagas(app.planilhas, usuario.autorizador);
  const opcoes = podeGerenciar ? await opcoesParaAbrirVaga(app.planilhas, usuario.autorizador) : null;
  const abertas = vagas.filter((v) => v.situacao === 'aberta');
  const encerradas = vagas.filter((v) => v.situacao === 'encerrada');

  return (
    <div className="space-y-6">
      <CabecalhoPagina
        trilha={trilha}
        titulo="Vagas e candidatos"
        descricao={podeGerenciar ? 'Abra vagas, acompanhe quem se candidatou e mova cada candidatura de etapa.' : 'As vagas da sua área ou serviço, com os candidatos de cada uma.'}
      />
      {opcoes && (
        <Secao titulo="Abrir vaga" id="t-abrir">
          {opcoes.cargos.length === 0 || opcoes.modelos.length === 0 ? (
            <EstadoVazio titulo="Falta cadastrar o que a vaga usa">
              {opcoes.cargos.length === 0 && <>Cadastre um cargo em <Link href="/admin/cargos" className="font-semibold underline">Cargos</Link>. </>}
              {opcoes.modelos.length === 0 && <>Cadastre um modelo em <Link href="/admin/modelos-etapas" className="font-semibold underline">Modelos de etapas</Link>.</>}
            </EstadoVazio>
          ) : (
            <FormularioComErro acao={acaoAbrirVaga} className="grid gap-3 sm:grid-cols-2">
              <Campo rotulo="Título" obrigatorio>
                <input name="titulo" required maxLength={120} className={estiloEntrada} />
              </Campo>
              <Campo rotulo="Tipo" obrigatorio dica="No banco de talentos só há o questionário, sem outras etapas.">
                <select name="tipo" defaultValue="vaga" className={estiloEntrada}>
                  <option value="vaga">Vaga</option>
                  <option value="banco_talentos">Banco de talentos</option>
                </select>
              </Campo>
              <Campo rotulo="Cargo" obrigatorio dica="As perguntas do questionário saem do cargo.">
                <select name="cargo_id" required className={estiloEntrada}>
                  {opcoes.cargos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </Campo>
              <Campo rotulo="Modelo de etapas" dica="Só para vaga (não vale para banco de talentos).">
                <select name="modelo_id" className={estiloEntrada}>
                  {opcoes.modelos.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                </select>
              </Campo>
              <Campo rotulo="Área" dica="Quem coordena a área vê e avança os candidatos. Em vaga, escolha a área ou o serviço.">
                <select name="area" defaultValue="" className={estiloEntrada}>
                  <option value="">—</option>
                  {opcoes.areas.map((a) => <option key={a.codigo} value={a.codigo}>{a.nome}</option>)}
                </select>
              </Campo>
              <Campo rotulo="Serviço" dica="Use no lugar da área, se a vaga é de um serviço.">
                <select name="servico" defaultValue="" className={estiloEntrada}>
                  <option value="">—</option>
                  {opcoes.servicos.map((s) => <option key={s.codigo} value={s.codigo}>{s.nome}</option>)}
                </select>
              </Campo>
              <div className="sm:col-span-2">
                <Campo rotulo="Descrição" dica="Opcional. Aparece para quem vê a vaga.">
                  <textarea name="descricao" rows={3} maxLength={1000} className={estiloEntrada} />
                </Campo>
              </div>
              <div className="sm:col-span-2">
                <BotaoEnviar enviando="Abrindo…">Abrir vaga</BotaoEnviar>
              </div>
            </FormularioComErro>
          )}
        </Secao>
      )}
      <Secao titulo="Vagas abertas" id="t-abertas">
        {abertas.length === 0 ? (
          <EstadoVazio titulo="Nenhuma vaga aberta">{podeGerenciar ? 'Abra a primeira vaga acima.' : 'Quando a instituição abrir uma vaga da sua área, ela aparece aqui.'}</EstadoVazio>
        ) : (
          <ul className="divide-y divide-borda">
            {abertas.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div>
                  <Link href={`/admin/vagas/${v.id}`} className="font-semibold underline-offset-2 hover:underline">{v.titulo}</Link>{' '}
                  {v.tipo === 'banco_talentos' && <Etiqueta tipo="info">Banco de talentos</Etiqueta>}
                  <p className="text-sm text-texto-suave">
                    {v.cargo} · {v.escopo} · {v.candidaturas} {v.candidaturas === 1 ? 'candidatura' : 'candidaturas'} ({v.emAndamento} em andamento)
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/admin/vagas/${v.id}`} className="inline-flex min-h-11 items-center rounded-campo border border-borda px-4 text-sm font-semibold hover:bg-fundo">Ver candidatos</Link>
                  {podeGerenciar && (
                    <FormularioConfirmado
                      acao={acaoEncerrarVaga}
                      campos={{ id: v.id, versao: v.versao }}
                      rotulo="Encerrar vaga"
                      pequeno
                      titulo={`Encerrar “${v.titulo}”?`}
                      mensagem="A vaga sai da página do candidato. As candidaturas ainda em andamento ficam marcadas como encerradas (“Vaga encerrada”). Nada é apagado, mas não dá para reabrir."
                      confirmar="Encerrar vaga"
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Secao>
      {encerradas.length > 0 && (
        <Secao titulo="Vagas encerradas" id="t-encerradas">
          <ul className="divide-y divide-borda">
            {encerradas.map((v) => (
              <li key={v.id} className="py-3 first:pt-0 last:pb-0">
                <Link href={`/admin/vagas/${v.id}`} className="font-semibold underline-offset-2 hover:underline">{v.titulo}</Link>
                <p className="text-sm text-texto-suave">{v.cargo} · {v.escopo} · {v.candidaturas} {v.candidaturas === 1 ? 'candidatura' : 'candidaturas'}</p>
              </li>
            ))}
          </ul>
        </Secao>
      )}
    </div>
  );
}
