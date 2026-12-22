import type { Metadata } from 'next';
import { listarCaracteristicas } from '@/modulos/talentos/aplicacao/gestao';
import { FormularioComErro } from '@/ui/formulario-com-erro';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { Campo, estiloEntrada } from '@/ui/campo';
import { FormularioConfirmado } from '@/ui/confirmar';
import { Excluidos } from '@/ui/excluidos';
import { CabecalhoPagina, EstadoVazio, Secao } from '@/ui/pagina';
import {
  acaoCriarCaracteristica,
  acaoCriarPergunta,
  acaoDesativarCaracteristica,
  acaoDesativarPergunta,
  acaoEditarPergunta,
  acaoReativarCaracteristica,
  acaoReativarPergunta,
} from '../acoes';
import { entrarEmCargos } from '../base';

export const metadata: Metadata = { title: 'Características e perguntas' };

export default async function CaracteristicasEPerguntas() {
  const { usuario, app, disponivel } = await entrarEmCargos();
  const trilha = [{ rotulo: 'Início', href: '/' }, { rotulo: 'Talentos', href: '/talentos' }, { rotulo: 'Cargos', href: '/talentos/cargos' }, { rotulo: 'Características e perguntas' }];
  if (!disponivel)
    return (
      <div className="space-y-6">
        <CabecalhoPagina trilha={trilha} titulo="Características e perguntas" />
        <EstadoVazio titulo="O banco de talentos ainda não está disponível">Fale com a administração da plataforma.</EstadoVazio>
      </div>
    );
  const todas = await listarCaracteristicas(app.planilhas, usuario.autorizador);
  const ativas = todas.filter((c) => c.ativo);
  const desativadas = todas.filter((c) => !c.ativo);

  return (
    <div className="space-y-6">
      <CabecalhoPagina
        trilha={trilha}
        titulo="Características e perguntas"
        descricao="Cada característica tem perguntas de concordância (de 1 a 5). Uma característica pode servir a vários cargos, com níveis diferentes."
      />
      <Secao titulo="Nova característica" id="t-nova">
        <FormularioComErro acao={acaoCriarCaracteristica} className="flex flex-wrap items-end gap-3">
          <Campo rotulo="Nome da característica" obrigatorio dica="Até 60 caracteres.">
            <input name="nome" required maxLength={60} className={`${estiloEntrada} w-72 max-w-full`} />
          </Campo>
          <BotaoEnviar enviando="Salvando…">Adicionar característica</BotaoEnviar>
        </FormularioComErro>
      </Secao>
      {ativas.length === 0 ? (
        <Secao titulo="Características ativas" id="t-ativas">
          <EstadoVazio titulo="Nenhuma característica ainda">Cadastre a primeira acima e escreva as perguntas dela.</EstadoVazio>
        </Secao>
      ) : (
        ativas.map((c) => {
          const perguntasAtivas = c.perguntas.filter((q) => q.ativo);
          const perguntasDesativadas = c.perguntas.filter((q) => !q.ativo);
          return (
            <Secao key={c.id} titulo={c.nome} id={`t-${c.id}`}>
              {perguntasAtivas.length === 0 ? (
                <EstadoVazio titulo="Sem perguntas">Sem pergunta, esta característica não aparece no questionário. Escreva a primeira abaixo.</EstadoVazio>
              ) : (
                <ul className="divide-y divide-borda">
                  {perguntasAtivas.map((q) => (
                    <li key={q.id} className="flex flex-wrap items-end justify-between gap-3 py-3 first:pt-0">
                      <FormularioComErro acao={acaoEditarPergunta} className="flex flex-1 flex-wrap items-end gap-3">
                        <input type="hidden" name="id" value={q.id} />
                        <input type="hidden" name="versao" value={q.versao} />
                        <Campo rotulo="Pergunta" dica="Concordância de 1 a 5.">
                          <input name="texto" required maxLength={300} defaultValue={q.texto} className={`${estiloEntrada} w-[32rem] max-w-full`} />
                        </Campo>
                        <BotaoEnviar enviando="Salvando…">Salvar pergunta</BotaoEnviar>
                      </FormularioComErro>
                      <FormularioConfirmado
                        acao={acaoDesativarPergunta}
                        campos={{ id: q.id, versao: q.versao }}
                        rotulo="Desativar"
                        pequeno
                        titulo="Desativar esta pergunta?"
                        mensagem="Ela deixa de aparecer em questionários novos. Quem já respondeu mantém a resposta e a aderência da época. Pode ser reativada depois."
                        confirmar="Desativar"
                      />
                    </li>
                  ))}
                </ul>
              )}
              <FormularioComErro acao={acaoCriarPergunta} className="mt-4 flex flex-wrap items-end gap-3 border-t border-borda pt-4">
                <input type="hidden" name="caracteristica_id" value={c.id} />
                <Campo rotulo="Nova pergunta" dica={`Uma frase para a pessoa concordar ou discordar, em “${c.nome}”.`}>
                  <input name="texto" required maxLength={300} className={`${estiloEntrada} w-[32rem] max-w-full`} />
                </Campo>
                <BotaoEnviar enviando="Salvando…">Adicionar pergunta</BotaoEnviar>
              </FormularioComErro>
              {perguntasDesativadas.length > 0 && (
                <Excluidos titulo="Perguntas desativadas" itens={perguntasDesativadas.map((q) => ({ id: q.id, versao: q.versao, nome: q.texto }))} acao={acaoReativarPergunta} mensagem="A pergunta volta a aparecer em questionários novos." />
              )}
              <div className="mt-4 flex justify-end">
                <FormularioConfirmado
                  acao={acaoDesativarCaracteristica}
                  campos={{ id: c.id, versao: c.versao }}
                  rotulo="Desativar característica"
                  pequeno
                  titulo={`Desativar “${c.nome}”?`}
                  mensagem="Ela deixa de aparecer em questionários novos de todos os cargos. O que já foi respondido continua guardado. Pode ser reativada depois."
                  confirmar="Desativar"
                />
              </div>
            </Secao>
          );
        })
      )}
      <Excluidos
        titulo="Características desativadas"
        itens={desativadas.map((c) => ({ id: c.id, versao: c.versao, nome: c.nome }))}
        acao={acaoReativarCaracteristica}
        mensagem="A característica volta a aparecer em questionários novos dos cargos a que está ligada."
      />
    </div>
  );
}
