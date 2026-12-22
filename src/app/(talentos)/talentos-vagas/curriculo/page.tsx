import { redirect } from 'next/navigation';
import { usosRestantes } from '@/modulos/talentos/aplicacao/agente';
import { AssistenteDoCurriculo } from '@/modulos/talentos/telas/assistente-do-curriculo';
import { lerMeuCurriculo } from '@/modulos/talentos/aplicacao/curriculo';
import { NIVEIS, ROTULO_NIVEL, ROTULO_SITUACAO, SITUACOES_FORMACAO } from '@/modulos/talentos/dominio/regras';
import { BarraDoCandidato, Mensagens, Moldura } from '@/modulos/talentos/telas/moldura';
import { agenteDoTalentos, aplicacaoDoTalentos, candidatoLogado, rotasDoTalentos } from '@/plataforma/talentos';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { Botao } from '@/ui/botao';
import { Campo, estiloEntrada } from '@/ui/campo';
import { Aviso } from '@/ui/aviso';
import { Indisponivel } from '../indisponivel';
import { acaoOrganizarCurriculo, acaoSair, acaoSalvarCurriculo } from '../acoes';

export const metadata = { title: 'Meu currículo' };

const cartao = 'space-y-3 rounded-lg border border-borda bg-superficie p-4';
const grade = 'grid gap-3 sm:grid-cols-2';

export default async function MeuCurriculo({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const rt = await rotasDoTalentos();
  const app = await aplicacaoDoTalentos();
  if (!app) return <Indisponivel />;
  const c = await candidatoLogado();
  if (!c) redirect(rt('/talentos-vagas/entrar'));
  const { erro, ok } = await searchParams;
  const m = await lerMeuCurriculo(app.planilhas, { tipo: 'candidato', candidatoId: c.id });
  // Sempre uma linha em branco no fim de cada lista, para adicionar sem outro botão.
  const formacoes = [...m.formacoes.map((f) => ({ ...f })), null];
  const experiencias = [...m.experiencias.map((x) => ({ ...x })), null];
  const comAgente = !!agenteDoTalentos(app);
  const restantes = comAgente ? await usosRestantes(app.planilhas, { tipo: 'candidato', candidatoId: c.id }) : 0;
  const vazio = !m.curriculo && m.formacoes.length === 0 && m.experiencias.length === 0;

  return (
    <Moldura
      instituicao={app.instituicao.nome}
      titulo="Meu currículo"
      descricao={`Olá, ${c.nome}. Seu currículo fica no banco de talentos da instituição.`}
      sair={
        <BarraDoCandidato
          rotas={rt}
          atual="curriculo"
          sair={
            <form action={acaoSair}>
              <Botao type="submit" variante="fantasma">Sair</Botao>
            </form>
          }
        />
      }
    >
      <Mensagens erro={erro} ok={ok} />
      {vazio && <Aviso tipo="info">Comece pelo seu currículo: preencha os campos abaixo e salve{comAgente ? ', ou peça ajuda por voz, texto ou arquivo pronto' : ''}. Você pode voltar e completar quando quiser.</Aviso>}
      {comAgente && <AssistenteDoCurriculo organizar={acaoOrganizarCurriculo} restantesInicial={restantes} />}
      <form action={acaoSalvarCurriculo} className="space-y-6">
        <input type="hidden" name="versao" value={m.curriculo?.versao ?? ''} />
        <section className={cartao} aria-labelledby="dados">
          <h2 id="dados" className="text-lg font-semibold">Dados pessoais</h2>
          <div className={grade}>
            <Campo rotulo="Telefone">
              <input name="telefone" defaultValue={m.curriculo?.telefone} maxLength={40} autoComplete="tel" className={estiloEntrada} />
            </Campo>
            <Campo rotulo="Cidade">
              <input name="cidade" defaultValue={m.curriculo?.cidade} maxLength={80} autoComplete="address-level2" className={estiloEntrada} />
            </Campo>
          </div>
          <Campo rotulo="Resumo ou objetivo" dica="Conte em poucas linhas quem você é e o que procura.">
            <textarea name="resumo" defaultValue={m.curriculo?.resumo} rows={4} maxLength={2000} className={estiloEntrada} />
          </Campo>
        </section>

        <section className="space-y-3" aria-labelledby="formacao">
          <h2 id="formacao" className="text-lg font-semibold">Formação acadêmica</h2>
          {formacoes.map((f, i) => (
            <fieldset key={f?.id ?? 'nova'} className={cartao}>
              <legend className="px-1 text-sm font-semibold text-texto-suave">{f ? `Formação ${i + 1}` : 'Adicionar formação'}</legend>
              <input type="hidden" name="f_id" value={f?.id ?? ''} />
              <div className={grade}>
                <Campo rotulo="Curso"><input name="f_curso" defaultValue={f?.curso ?? ''} maxLength={120} className={estiloEntrada} /></Campo>
                <Campo rotulo="Instituição de ensino"><input name="f_escola" defaultValue={f?.instituicao_ensino ?? ''} maxLength={120} className={estiloEntrada} /></Campo>
                <Campo rotulo="Nível">
                  <select name="f_nivel" defaultValue={f?.nivel ?? 'graduacao'} className={estiloEntrada}>
                    {NIVEIS.map((n) => <option key={n} value={n}>{ROTULO_NIVEL[n]}</option>)}
                  </select>
                </Campo>
                <Campo rotulo="Situação">
                  <select name="f_situacao" defaultValue={f?.situacao ?? 'concluido'} className={estiloEntrada}>
                    {SITUACOES_FORMACAO.map((s) => <option key={s} value={s}>{ROTULO_SITUACAO[s]}</option>)}
                  </select>
                </Campo>
                <Campo rotulo="Início"><input name="f_inicio" type="date" defaultValue={f?.inicio ?? ''} className={estiloEntrada} /></Campo>
                <Campo rotulo="Fim"><input name="f_fim" type="date" defaultValue={f?.fim ?? ''} className={estiloEntrada} /></Campo>
              </div>
              {f && (
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" name="f_remover" value={i} className="size-4" /> Retirar esta formação ao salvar
                </label>
              )}
            </fieldset>
          ))}
        </section>

        <section className="space-y-3" aria-labelledby="experiencia">
          <h2 id="experiencia" className="text-lg font-semibold">Experiência profissional</h2>
          {experiencias.map((x, i) => (
            <fieldset key={x?.id ?? 'nova'} className={cartao}>
              <legend className="px-1 text-sm font-semibold text-texto-suave">{x ? `Experiência ${i + 1}` : 'Adicionar experiência'}</legend>
              <input type="hidden" name="x_id" value={x?.id ?? ''} />
              <div className={grade}>
                <Campo rotulo="Empresa ou local"><input name="x_empresa" defaultValue={x?.empresa ?? ''} maxLength={120} className={estiloEntrada} /></Campo>
                <Campo rotulo="Cargo"><input name="x_cargo" defaultValue={x?.cargo ?? ''} maxLength={120} className={estiloEntrada} /></Campo>
                <Campo rotulo="Início"><input name="x_inicio" type="date" defaultValue={x?.inicio ?? ''} className={estiloEntrada} /></Campo>
                <Campo rotulo="Fim" dica="Deixe vazio se ainda trabalha aqui."><input name="x_fim" type="date" defaultValue={x?.fim ?? ''} className={estiloEntrada} /></Campo>
              </div>
              <Campo rotulo="Atividades"><textarea name="x_atividades" defaultValue={x?.atividades ?? ''} rows={3} maxLength={2000} className={estiloEntrada} /></Campo>
              {x && (
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" name="x_remover" value={i} className="size-4" /> Retirar esta experiência ao salvar
                </label>
              )}
            </fieldset>
          ))}
        </section>

        <BotaoEnviar enviando="Salvando…">Salvar currículo</BotaoEnviar>
        <p className="text-sm text-texto-suave">Para adicionar outra formação ou experiência, salve: uma nova linha em branco aparece no fim da lista.</p>
      </form>
    </Moldura>
  );
}
