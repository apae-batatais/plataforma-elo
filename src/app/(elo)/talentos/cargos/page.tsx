import type { Metadata } from 'next';
import Link from 'next/link';
import { listarCargos } from '@/modulos/talentos/aplicacao/gestao';
import { FormularioComErro } from '@/ui/formulario-com-erro';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { Campo, estiloEntrada } from '@/ui/campo';
import { FormularioConfirmado } from '@/ui/confirmar';
import { Excluidos } from '@/ui/excluidos';
import { CabecalhoPagina, EstadoVazio, Secao } from '@/ui/pagina';
import { acaoCriarCargo, acaoDesativarCargo, acaoReativarCargo } from './acoes';
import { entrarEmCargos } from './base';

export const metadata: Metadata = { title: 'Cargos' };

export default async function Cargos() {
  const { usuario, app, disponivel } = await entrarEmCargos();
  const trilha = [{ rotulo: 'Início', href: '/' }, { rotulo: 'Talentos', href: '/talentos' }, { rotulo: 'Cargos' }];
  if (!disponivel)
    return (
      <div className="space-y-6">
        <CabecalhoPagina trilha={trilha} titulo="Cargos" />
        <EstadoVazio titulo="O banco de talentos ainda não está disponível">O cadastro de cargos aparece quando a instituição tiver o banco de dados criado. Fale com a administração da plataforma.</EstadoVazio>
      </div>
    );
  const todos = await listarCargos(app.planilhas, usuario.autorizador);
  const ativos = todos.filter((c) => c.ativo);
  const desativados = todos.filter((c) => !c.ativo);

  return (
    <div className="space-y-6">
      <CabecalhoPagina
        trilha={trilha}
        titulo="Cargos"
        descricao="Cada cargo tem as características esperadas e o nível de cada uma. O questionário de fit cultural sai daí."
        acoes={
          <Link href="/talentos/cargos/caracteristicas" className="rounded-campo border border-borda px-4 py-2 text-sm font-semibold hover:bg-fundo">
            Características e perguntas
          </Link>
        }
      />
      <Secao titulo="Novo cargo" id="t-novo">
        <FormularioComErro acao={acaoCriarCargo} className="flex flex-wrap items-end gap-3">
          <Campo rotulo="Nome do cargo" obrigatorio dica="Até 80 caracteres.">
            <input name="nome" required maxLength={80} className={`${estiloEntrada} w-72 max-w-full`} />
          </Campo>
          <Campo rotulo="Descrição" dica="Opcional, até 500 caracteres.">
            <input name="descricao" maxLength={500} className={`${estiloEntrada} w-96 max-w-full`} />
          </Campo>
          <BotaoEnviar enviando="Salvando…">Adicionar cargo</BotaoEnviar>
        </FormularioComErro>
      </Secao>
      <Secao titulo="Cargos ativos" id="t-ativos">
        {ativos.length === 0 ? (
          <EstadoVazio titulo="Nenhum cargo ainda">Cadastre o primeiro cargo acima e depois escolha as características dele.</EstadoVazio>
        ) : (
          <ul className="divide-y divide-borda">
            {ativos.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div>
                  <Link href={`/talentos/cargos/${c.id}`} className="font-semibold underline-offset-2 hover:underline">
                    {c.nome}
                  </Link>
                  <p className="text-sm text-texto-suave">
                    {c.caracteristicas.length === 0 ? 'Sem características ainda' : `${c.caracteristicas.length} ${c.caracteristicas.length === 1 ? 'característica' : 'características'}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/talentos/cargos/${c.id}`} className="inline-flex min-h-11 items-center rounded-campo border border-borda px-4 text-sm font-semibold hover:bg-fundo">
                    Características e níveis
                  </Link>
                  <FormularioConfirmado
                    acao={acaoDesativarCargo}
                    campos={{ id: c.id, versao: c.versao }}
                    rotulo="Desativar"
                    pequeno
                    titulo={`Desativar “${c.nome}”?`}
                    mensagem="O cargo deixa de poder receber vagas novas. O que já foi respondido continua guardado. Pode ser reativado depois."
                    confirmar="Desativar"
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Secao>
      <Excluidos
        titulo="Cargos desativados"
        itens={desativados.map((c) => ({ id: c.id, versao: c.versao, nome: c.nome }))}
        acao={acaoReativarCargo}
        mensagem="O cargo volta a poder receber vagas novas."
      />
    </div>
  );
}
