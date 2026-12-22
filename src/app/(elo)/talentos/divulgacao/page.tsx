import type { Metadata } from 'next';
import { lerDivulgacaoParaEdicao } from '@/modulos/talentos/aplicacao/divulgacao';
import { LIMITES_CONTEUDO, LIMITES_DIVULGACAO } from '@/modulos/talentos/dominio/divulgacao';
import { AdicionarImagem } from '@/modulos/talentos/telas/adicionar-imagem';
import { Compartilhar } from '@/modulos/talentos/telas/compartilhar';
import { caminhoDoTalentos } from '@/plataforma/caminho-talentos';
import { enderecoDaInstituicao } from '@/plataforma/talentos';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { LinkBotao } from '@/ui/botao';
import { Campo, estiloEntrada } from '@/ui/campo';
import { FormularioConfirmado } from '@/ui/confirmar';
import { FormularioComErro } from '@/ui/formulario-com-erro';
import { Aviso } from '@/ui/aviso';
import { CabecalhoPagina, EstadoVazio, Secao } from '@/ui/pagina';
import { acaoIniciarEnvioImagem, acaoMoverImagem, acaoRegistrarImagem, acaoRetirarImagem, acaoSalvarBeneficios, acaoSalvarDepoimentos, acaoSalvarDivulgacao, acaoSalvarNumeros } from './acoes';
import { entrarEmDivulgacao } from './base';

export const metadata: Metadata = { title: 'Divulgação do Talentos' };

export default async function DivulgacaoDoTalentos() {
  const { usuario, app, disponivel } = await entrarEmDivulgacao();
  const publico = caminhoDoTalentos(app.instituicao.codigo, '/talentos-vagas');
  const enderecoCompleto = `${await enderecoDaInstituicao(app.instituicao.codigo)}/talentos-vagas`;
  const trilha = [{ rotulo: 'Início', href: '/' }, { rotulo: 'Talentos', href: '/talentos' }, { rotulo: 'Divulgação do Talentos' }];
  if (!disponivel)
    return (
      <div className="space-y-6">
        <CabecalhoPagina trilha={trilha} titulo="Divulgação do Talentos" />
        <EstadoVazio titulo="O banco de talentos ainda não está disponível">A divulgação aparece quando a instituição tiver o banco de dados criado. Fale com a administração da plataforma.</EstadoVazio>
      </div>
    );
  const d = await lerDivulgacaoParaEdicao(app.planilhas, usuario.autorizador);
  return (
    <div className="space-y-6">
      <CabecalhoPagina
        trilha={trilha}
        titulo="Divulgação do Talentos"
        descricao="O texto, os depoimentos, os números de impacto, os benefícios e as imagens da página pública do Talentos, que quem chega pelo link da instituição vê antes de criar a conta."
        acoes={
          <>
            <LinkBotao href={publico} variante="secundario" target="_blank" rel="noopener">Ver a página pública</LinkBotao>
            <Compartilhar caminho={publico} />
          </>
        }
      />
      <p className="text-sm text-texto-suave">
        Endereço da página pública, para usar em cartaz, site ou mensagem:{' '}
        <code className="select-all break-all rounded-campo bg-fundo px-2 py-1 font-mono text-texto">{enderecoCompleto}</code>
      </p>
      <Secao titulo="Textos" id="t-textos">
        <FormularioComErro acao={acaoSalvarDivulgacao} className="space-y-4">
          <input type="hidden" name="versao" value={d.versao ?? ''} />
          <Campo rotulo="Título" dica="Aparece no alto da página. Deixe em branco para usar o padrão.">
            <input name="titulo" maxLength={LIMITES_DIVULGACAO.titulo} defaultValue={d.titulo} className={`${estiloEntrada} w-full max-w-xl`} />
          </Campo>
          <Campo rotulo="Quem somos (missão)" dica="Conte em poucas linhas o que a instituição faz. Até 1.500 caracteres. Sem este texto, a seção “Quem somos” não aparece.">
            <textarea name="missao" rows={5} maxLength={LIMITES_DIVULGACAO.texto} defaultValue={d.missao} className={estiloEntrada} />
          </Campo>
          <Campo rotulo="Processo seletivo" dica="Explique como funciona a seleção. Até 1.500 caracteres. Em branco, a página usa um texto padrão.">
            <textarea name="processo_seletivo" rows={4} maxLength={LIMITES_DIVULGACAO.texto} defaultValue={d.processoSeletivo} className={estiloEntrada} />
          </Campo>
          <BotaoEnviar enviando="Salvando…">Salvar divulgação</BotaoEnviar>
        </FormularioComErro>
      </Secao>
      <Secao titulo={`Depoimentos (${d.depoimentos.length} de ${LIMITES_CONTEUDO.depoimentos})`} id="t-depoimentos">
        <FormularioComErro acao={acaoSalvarDepoimentos} className="space-y-5">
          <input type="hidden" name="versao" value={d.versao ?? ''} />
          <p className="text-sm text-texto-suave">
            Depoimento é público: qualquer pessoa na internet pode ler. Publique só com a concordância de quem o deu. Sem foto. Deixar os três campos de um depoimento em branco o retira da página
            {d.depoimentos.length === 0 && ' (nada cadastrado: esta seção não aparece na página pública)'}.
          </p>
          {Array.from({ length: LIMITES_CONTEUDO.depoimentos }, (_, k) => {
            const x = d.depoimentos[k];
            return (
              <fieldset key={k} className="space-y-3 rounded-lg border border-borda p-4">
                <legend className="px-1 text-sm font-semibold">Depoimento {k + 1}</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Campo rotulo="Nome"><input name={`nome_${k}`} maxLength={LIMITES_CONTEUDO.nome} defaultValue={x?.nome ?? ''} className={estiloEntrada} /></Campo>
                  <Campo rotulo="Cargo"><input name={`cargo_${k}`} maxLength={LIMITES_CONTEUDO.cargo} defaultValue={x?.cargo ?? ''} className={estiloEntrada} /></Campo>
                </div>
                <Campo rotulo="Depoimento" dica={`Até ${LIMITES_CONTEUDO.depoimento} caracteres.`}>
                  <textarea name={`texto_${k}`} rows={3} maxLength={LIMITES_CONTEUDO.depoimento} defaultValue={x?.texto ?? ''} className={estiloEntrada} />
                </Campo>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" name={`consentimento_${k}`} className="mt-1" />
                  <span>Esta pessoa concordou em ter o nome, o cargo e o texto publicados.</span>
                </label>
                {x && (
                  <p className="text-sm text-texto-suave">
                    Confirmado em {new Date(x.confirmadoEm).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })} por {x.confirmadoPor}. Para manter, não precisa marcar de novo; ao mudar o texto, marque.
                  </p>
                )}
                {x?.antigo && (
                  <Aviso tipo="atencao">Confirmado há mais de 6 meses: confira se a pessoa ainda está na instituição e se concorda; marque de novo para renovar.</Aviso>
                )}
              </fieldset>
            );
          })}
          <BotaoEnviar enviando="Salvando…">Salvar depoimentos</BotaoEnviar>
        </FormularioComErro>
      </Secao>
      <Secao titulo={`Números de impacto (${d.numeros.length} de ${LIMITES_CONTEUDO.numeros})`} id="t-numeros">
        <FormularioComErro acao={acaoSalvarNumeros} className="space-y-4">
          <input type="hidden" name="versao" value={d.versao ?? ''} />
          <p className="text-sm text-texto-suave">Digite o número e o que ele significa; o Elo não calcula nada. Deixar os dois campos em branco retira o número da página{d.numeros.length === 0 && ' (nada cadastrado: esta seção não aparece na página pública)'}.</p>
          {Array.from({ length: LIMITES_CONTEUDO.numeros }, (_, k) => (
            <div key={k} className="grid gap-3 sm:grid-cols-[12rem_1fr]">
              <Campo rotulo={`Número ${k + 1}`} dica="Ex.: 1.200, 30 anos, +500"><input name={`valor_${k}`} maxLength={LIMITES_CONTEUDO.valor} defaultValue={d.numeros[k]?.valor ?? ''} className={estiloEntrada} /></Campo>
              <Campo rotulo="O que ele significa" dica="Uma frase curta."><input name={`legenda_${k}`} maxLength={LIMITES_CONTEUDO.legenda} defaultValue={d.numeros[k]?.legenda ?? ''} className={estiloEntrada} /></Campo>
            </div>
          ))}
          <BotaoEnviar enviando="Salvando…">Salvar números</BotaoEnviar>
        </FormularioComErro>
      </Secao>
      <Secao titulo={`Benefícios (${d.beneficios.length} de ${LIMITES_CONTEUDO.beneficios})`} id="t-beneficios">
        <FormularioComErro acao={acaoSalvarBeneficios} className="space-y-4">
          <input type="hidden" name="versao" value={d.versao ?? ''} />
          <p className="text-sm text-texto-suave">Um benefício por linha, em texto curto. Deixar a linha em branco a retira da página{d.beneficios.length === 0 && ' (nada cadastrado: esta seção não aparece na página pública)'}.</p>
          {Array.from({ length: LIMITES_CONTEUDO.beneficios }, (_, k) => (
            <Campo key={k} rotulo={`Benefício ${k + 1}`}><input name={`beneficio_${k}`} maxLength={LIMITES_CONTEUDO.beneficio} defaultValue={d.beneficios[k]?.texto ?? ''} className={`${estiloEntrada} max-w-xl`} /></Campo>
          ))}
          <BotaoEnviar enviando="Salvando…">Salvar benefícios</BotaoEnviar>
        </FormularioComErro>
      </Secao>
      <Secao titulo={`Imagens do carrossel (${d.imagens.length} de ${LIMITES_DIVULGACAO.imagens})`} id="t-imagens">
        {d.imagens.length === 0 ? (
          <EstadoVazio titulo="Nenhuma imagem ainda">Adicione imagens abaixo para o carrossel aparecer na página pública.</EstadoVazio>
        ) : (
          <ul className="divide-y divide-borda">
            {d.imagens.map((i, k) => (
              <li key={i.id} className="flex flex-wrap items-center gap-4 py-3 first:pt-0 last:pb-0">
                {/* Imagem da própria instituição, entregue pela rota pública do Elo. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={i.url} alt={i.textoAlternativo} width={96} height={64} className="h-16 w-24 rounded-lg border border-borda object-cover" />
                <div className="min-w-48 flex-1">
                  <p className="text-sm font-semibold">Imagem {k + 1}</p>
                  <p className="text-sm text-texto-suave">{i.textoAlternativo}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {k > 0 && (
                    <form action={acaoMoverImagem}>
                      <input type="hidden" name="id" value={i.id} />
                      <input type="hidden" name="versao" value={i.versao} />
                      <input type="hidden" name="sentido" value="subir" />
                      <BotaoEnviar variante="secundario" enviando="Movendo…">Subir</BotaoEnviar>
                    </form>
                  )}
                  {k < d.imagens.length - 1 && (
                    <form action={acaoMoverImagem}>
                      <input type="hidden" name="id" value={i.id} />
                      <input type="hidden" name="versao" value={i.versao} />
                      <input type="hidden" name="sentido" value="descer" />
                      <BotaoEnviar variante="secundario" enviando="Movendo…">Descer</BotaoEnviar>
                    </form>
                  )}
                  <FormularioConfirmado
                    acao={acaoRetirarImagem}
                    campos={{ id: i.id, versao: i.versao }}
                    rotulo="Retirar"
                    pequeno
                    titulo="Retirar esta imagem?"
                    mensagem="A imagem some da página pública na hora. O arquivo continua guardado e você pode enviar de novo."
                    confirmar="Retirar"
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-sm text-texto-suave">A foto abre a página: descreva o que ela mostra como um convite (ex.: equipe em reunião). É o que o leitor de tela lê.</p>
        <div className="mt-4">
          {app.arquivos ? (
            <AdicionarImagem iniciar={acaoIniciarEnvioImagem} registrar={acaoRegistrarImagem} cheio={d.imagens.length >= LIMITES_DIVULGACAO.imagens} />
          ) : (
            <p className="text-sm text-texto-suave">Anexos não estão ativos nesta instituição.</p>
          )}
        </div>
      </Secao>
    </div>
  );
}
