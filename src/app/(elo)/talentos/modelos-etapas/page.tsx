import type { Metadata } from 'next';
import { listarModelos, type ModeloDaTela } from '@/modulos/talentos/aplicacao/modelos';
import { CATALOGO_DE_ETAPAS, ETAPA_QUESTIONARIO, MAXIMO_DE_ETAPAS } from '@/modulos/talentos/dominio/regras';
import { FormularioComErro } from '@/ui/formulario-com-erro';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { Campo, estiloEntrada } from '@/ui/campo';
import { FormularioConfirmado } from '@/ui/confirmar';
import { Excluidos } from '@/ui/excluidos';
import { Aviso } from '@/ui/aviso';
import { CabecalhoPagina, EstadoVazio, Etiqueta, Secao } from '@/ui/pagina';
import { acaoCopiarModelo, acaoCriarModelo, acaoDesativarModelo, acaoEditarModelo, acaoReativarModelo } from './acoes';
import { entrarEmModelos } from './base';

export const metadata: Metadata = { title: 'Modelos de etapas' };

const campos = Array.from({ length: MAXIMO_DE_ETAPAS }, (_, i) => i + 1);

function CamposDeEtapas({ etapas, prefixo }: { etapas: string[]; prefixo: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <p className="text-sm text-texto-suave sm:col-span-2">
        A etapa “{ETAPA_QUESTIONARIO.nome}” já vem primeiro em toda vaga. Escolha as seguintes, em ordem (até {MAXIMO_DE_ETAPAS}); deixe vazio o que não usar.
      </p>
      {campos.map((n) => (
        <Campo key={n} rotulo={`Etapa ${n}`}>
          <input name={`etapa_${n}`} list="catalogo-etapas" maxLength={60} defaultValue={etapas[n - 1] ?? ''} id={`${prefixo}-${n}`} className={estiloEntrada} />
        </Campo>
      ))}
    </div>
  );
}

function CartaoDoModelo({ m }: { m: ModeloDaTela }) {
  return (
    <li className="space-y-3 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">{m.nome}</h3>
        {m.emUso && <Etiqueta tipo="info">Em vaga aberta</Etiqueta>}
      </div>
      <p className="text-sm text-texto-suave">{[ETAPA_QUESTIONARIO.nome, ...m.etapas].join(' → ')}</p>
      {m.emUso ? (
        <Aviso tipo="info">Este modelo está em uma vaga aberta e não pode mudar. Copie para um modelo novo se precisar de outra sequência.</Aviso>
      ) : (
        <details className="rounded-lg border border-borda p-3">
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">Editar etapas</summary>
          <FormularioComErro acao={acaoEditarModelo} className="mt-3 space-y-3">
            <input type="hidden" name="id" value={m.id} />
            <input type="hidden" name="versao" value={m.versao} />
            <Campo rotulo="Nome do modelo" obrigatorio>
              <input name="nome" required maxLength={80} defaultValue={m.nome} className={`${estiloEntrada} w-72 max-w-full`} />
            </Campo>
            <CamposDeEtapas etapas={m.etapas} prefixo={`e-${m.id}`} />
            <BotaoEnviar enviando="Salvando…">Salvar modelo</BotaoEnviar>
          </FormularioComErro>
        </details>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <FormularioComErro acao={acaoCopiarModelo} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="id" value={m.id} />
          <Campo rotulo="Copiar para um modelo novo" dica="Dê um nome para a cópia.">
            <input name="nome_novo" required maxLength={80} className={`${estiloEntrada} w-64 max-w-full`} />
          </Campo>
          <BotaoEnviar variante="secundario" enviando="Copiando…">Copiar</BotaoEnviar>
        </FormularioComErro>
        {!m.emUso && (
          <FormularioConfirmado
            acao={acaoDesativarModelo}
            campos={{ id: m.id, versao: m.versao }}
            rotulo="Desativar"
            pequeno
            titulo={`Desativar “${m.nome}”?`}
            mensagem="O modelo deixa de aparecer ao abrir vagas novas. Vagas que já usaram continuam como estão. Pode ser reativado depois."
            confirmar="Desativar"
          />
        )}
      </div>
    </li>
  );
}

export default async function ModelosDeEtapas() {
  const { usuario, app, disponivel } = await entrarEmModelos();
  const trilha = [{ rotulo: 'Início', href: '/' }, { rotulo: 'Talentos', href: '/talentos' }, { rotulo: 'Modelos de etapas' }];
  if (!disponivel)
    return (
      <div className="space-y-6">
        <CabecalhoPagina trilha={trilha} titulo="Modelos de etapas" />
        <EstadoVazio titulo="O banco de talentos ainda não está disponível">Os modelos aparecem quando a instituição tiver o banco de dados criado. Fale com a administração da plataforma.</EstadoVazio>
      </div>
    );
  const todos = await listarModelos(app.planilhas, usuario.autorizador);
  const ativos = todos.filter((m) => m.ativo);
  const desativados = todos.filter((m) => !m.ativo);

  return (
    <div className="space-y-6">
      <CabecalhoPagina trilha={trilha} titulo="Modelos de etapas" descricao="Um modelo é a sequência de fases de uma vaga, depois do questionário. Vagas diferentes podem usar o mesmo modelo." />
      <datalist id="catalogo-etapas">
        {CATALOGO_DE_ETAPAS.map((e) => <option key={e} value={e} />)}
      </datalist>
      <Secao titulo="Novo modelo" id="t-novo">
        <FormularioComErro acao={acaoCriarModelo} className="space-y-3">
          <Campo rotulo="Nome do modelo" obrigatorio dica="Ex.: triagem e entrevista.">
            <input name="nome" required maxLength={80} className={`${estiloEntrada} w-72 max-w-full`} />
          </Campo>
          <CamposDeEtapas etapas={[]} prefixo="novo" />
          <BotaoEnviar enviando="Salvando…">Adicionar modelo</BotaoEnviar>
        </FormularioComErro>
      </Secao>
      <Secao titulo="Modelos ativos" id="t-ativos">
        {ativos.length === 0 ? (
          <EstadoVazio titulo="Nenhum modelo ainda">Cadastre o primeiro modelo acima para poder abrir vagas.</EstadoVazio>
        ) : (
          <ul className="divide-y divide-borda">{ativos.map((m) => <CartaoDoModelo key={m.id} m={m} />)}</ul>
        )}
      </Secao>
      <Excluidos titulo="Modelos desativados" itens={desativados.map((m) => ({ id: m.id, versao: m.versao, nome: m.nome }))} acao={acaoReativarModelo} mensagem="O modelo volta a aparecer ao abrir vagas." />
    </div>
  );
}
