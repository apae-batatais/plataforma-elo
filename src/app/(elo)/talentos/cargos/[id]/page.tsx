import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { listarCaracteristicas, listarCargos } from '@/modulos/talentos/aplicacao/gestao';
import { NIVEL_MAXIMO, NIVEL_MINIMO } from '@/modulos/talentos/dominio/aderencia';
import { FormularioComErro } from '@/ui/formulario-com-erro';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { Campo, estiloEntrada } from '@/ui/campo';
import { FormularioConfirmado } from '@/ui/confirmar';
import { CabecalhoPagina, EstadoVazio, Secao } from '@/ui/pagina';
import { acaoCriarCaracteristica, acaoDefinirNivel, acaoEditarCargo, acaoRetirarCaracteristicaDoCargo } from '../acoes';
import { entrarEmCargos } from '../base';

export const metadata: Metadata = { title: 'Cargo' };

const NIVEIS = Array.from({ length: NIVEL_MAXIMO - NIVEL_MINIMO + 1 }, (_, i) => NIVEL_MINIMO + i);
const ROTULO_NIVEL: Record<number, string> = { 1: '1 · quase nunca', 2: '2 · poucas vezes', 3: '3 · às vezes', 4: '4 · quase sempre', 5: '5 · sempre' };

export default async function CargoDetalhe({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { usuario, app, disponivel } = await entrarEmCargos();
  if (!disponivel) notFound();
  const cargo = (await listarCargos(app.planilhas, usuario.autorizador)).find((c) => c.id === id);
  if (!cargo) notFound();
  const catalogo = (await listarCaracteristicas(app.planilhas, usuario.autorizador)).filter((c) => c.ativo);
  const caminho = `/talentos/cargos/${cargo.id}`;
  const semPerguntas = cargo.caracteristicas.filter((c) => c.ativa && !(catalogo.find((x) => x.id === c.caracteristicaId)?.perguntas.some((q) => q.ativo)));

  return (
    <div className="space-y-6">
      <CabecalhoPagina
        trilha={[{ rotulo: 'Início', href: '/' }, { rotulo: 'Talentos', href: '/talentos' }, { rotulo: 'Cargos', href: '/talentos/cargos' }, { rotulo: cargo.nome }]}
        titulo={cargo.nome}
        descricao={cargo.ativo ? 'Escolha as características que o cargo espera e o nível de cada uma.' : 'Este cargo está desativado. Reative-o na lista de cargos para usá-lo.'}
      />
      <Secao titulo="Dados do cargo" id="t-dados">
        <FormularioComErro acao={acaoEditarCargo} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="id" value={cargo.id} />
          <input type="hidden" name="versao" value={cargo.versao} />
          <Campo rotulo="Nome do cargo" obrigatorio>
            <input name="nome" required maxLength={80} defaultValue={cargo.nome} className={`${estiloEntrada} w-72 max-w-full`} />
          </Campo>
          <Campo rotulo="Descrição" dica="Opcional.">
            <input name="descricao" maxLength={500} defaultValue={cargo.descricao} className={`${estiloEntrada} w-96 max-w-full`} />
          </Campo>
          <BotaoEnviar enviando="Salvando…">Salvar dados</BotaoEnviar>
        </FormularioComErro>
      </Secao>
      <Secao titulo="Características esperadas e nível" id="t-caracteristicas">
        <p className="mb-4 text-sm text-texto-suave">
          O nível vai de 1 a 5: é o quanto o cargo espera que a pessoa concorde com as perguntas da característica. A aderência de quem responde sai por característica, só como alta, média ou baixa.
        </p>
        {cargo.caracteristicas.length === 0 ? (
          <EstadoVazio titulo="Nenhuma característica neste cargo">Escolha uma abaixo, com o nível esperado.</EstadoVazio>
        ) : (
          <ul className="divide-y divide-borda">
            {cargo.caracteristicas.map((c) => (
              <li key={c.ligacaoId} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <span className="font-semibold">
                  {c.nome}
                  {!c.ativa && <span className="ml-2 text-sm font-normal text-texto-suave">(característica desativada: não entra em questionário novo)</span>}
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <FormularioComErro acao={acaoDefinirNivel} className="flex items-center gap-2">
                    <input type="hidden" name="cargo_id" value={cargo.id} />
                    <input type="hidden" name="caracteristica_id" value={c.caracteristicaId} />
                    <label className="text-sm" htmlFor={`nivel-${c.ligacaoId}`}>
                      Nível esperado
                    </label>
                    <select id={`nivel-${c.ligacaoId}`} name="nivel" defaultValue={c.nivel} className={`${estiloEntrada} w-48`}>
                      {NIVEIS.map((n) => (
                        <option key={n} value={n}>
                          {ROTULO_NIVEL[n]}
                        </option>
                      ))}
                    </select>
                    <BotaoEnviar enviando="Salvando…">Salvar nível</BotaoEnviar>
                  </FormularioComErro>
                  <FormularioConfirmado
                    acao={acaoRetirarCaracteristicaDoCargo}
                    campos={{ id: c.ligacaoId, versao: c.versao, cargo_id: cargo.id }}
                    rotulo="Retirar do cargo"
                    pequeno
                    titulo={`Retirar “${c.nome}” deste cargo?`}
                    mensagem="A característica deixa de valer para questionários novos deste cargo. Quem já respondeu mantém a resposta e a aderência da época. Dá para ligar de novo depois."
                    confirmar="Retirar"
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
        {semPerguntas.length > 0 && (
          <p className="mt-4 text-sm" role="note">
            Atenção: {semPerguntas.map((c) => c.nome).join(', ')} {semPerguntas.length === 1 ? 'ainda não tem' : 'ainda não têm'} pergunta. Cadastre em{' '}
            <Link href="/talentos/cargos/caracteristicas" className="underline">
              Características e perguntas
            </Link>
            .
          </p>
        )}
      </Secao>
      {cargo.ativo && (
        <Secao titulo="Adicionar característica ao cargo" id="t-adicionar">
          {catalogo.length === 0 ? (
            <EstadoVazio titulo="Nenhuma característica cadastrada">Crie a primeira no campo abaixo.</EstadoVazio>
          ) : (
            <FormularioComErro acao={acaoDefinirNivel} className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="cargo_id" value={cargo.id} />
              <Campo rotulo="Característica" obrigatorio>
                <select name="caracteristica_id" required defaultValue="" className={`${estiloEntrada} w-64 max-w-full`}>
                  <option value="" disabled>
                    Escolha…
                  </option>
                  {catalogo.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo rotulo="Nível esperado" obrigatorio>
                <select name="nivel" required defaultValue="3" className={`${estiloEntrada} w-48`}>
                  {NIVEIS.map((n) => (
                    <option key={n} value={n}>
                      {ROTULO_NIVEL[n]}
                    </option>
                  ))}
                </select>
              </Campo>
              <BotaoEnviar enviando="Salvando…">Adicionar ao cargo</BotaoEnviar>
            </FormularioComErro>
          )}
          <FormularioComErro acao={acaoCriarCaracteristica} className="mt-5 flex flex-wrap items-end gap-3 border-t border-borda pt-5">
            <input type="hidden" name="volta" value={caminho} />
            <Campo rotulo="Ou crie uma característica nova" dica="Depois, escolha-a na lista acima e cadastre as perguntas dela.">
              <input name="nome" required maxLength={60} className={`${estiloEntrada} w-72 max-w-full`} />
            </Campo>
            <BotaoEnviar enviando="Salvando…">Criar característica</BotaoEnviar>
          </FormularioComErro>
        </Secao>
      )}
    </div>
  );
}
