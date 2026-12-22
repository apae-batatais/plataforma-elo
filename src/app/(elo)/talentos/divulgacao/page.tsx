import type { Metadata } from 'next';
import { lerDivulgacaoParaEdicao } from '@/modulos/talentos/aplicacao/divulgacao';
import { LIMITES_DIVULGACAO } from '@/modulos/talentos/dominio/divulgacao';
import { AdicionarImagem } from '@/modulos/talentos/telas/adicionar-imagem';
import { Compartilhar } from '@/modulos/talentos/telas/compartilhar';
import { caminhoDoTalentos } from '@/plataforma/caminho-talentos';
import { enderecoDaInstituicao } from '@/plataforma/talentos';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { LinkBotao } from '@/ui/botao';
import { Campo, estiloEntrada } from '@/ui/campo';
import { FormularioConfirmado } from '@/ui/confirmar';
import { FormularioComErro } from '@/ui/formulario-com-erro';
import { CabecalhoPagina, EstadoVazio, Secao } from '@/ui/pagina';
import { acaoIniciarEnvioImagem, acaoMoverImagem, acaoRegistrarImagem, acaoRetirarImagem, acaoSalvarDivulgacao } from './acoes';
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
        descricao="O texto e as imagens da página pública do Talentos, que quem chega pelo link da instituição vê antes de criar a conta."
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
