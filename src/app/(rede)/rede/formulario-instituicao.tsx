'use client';

/**
 * Cadastro (ou alteração) de uma instituição da rede. Em caso de erro, a
 * mensagem aparece aqui e nada do que foi digitado se perde.
 */
import { useActionState } from 'react';
import { Aviso } from '@/ui/aviso';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { Campo, estiloEntrada } from '@/ui/campo';
import { ENDERECO_DO_ARQUIVO } from '@/nucleo/armazenamento/pastas';
import type { LinhaInstituicao } from '@/nucleo/rede/rede';

type Estado = { erro?: string; valores?: Record<string, string> };
type Acao = (estado: Estado, f: FormData) => Promise<Estado>;

export function FormularioInstituicao({
  acao,
  instituicao,
}: {
  acao: Acao;
  instituicao?: LinhaInstituicao;
}) {
  const [estado, enviar] = useActionState(acao, {});
  const i = instituicao;
  // Depois de um erro, os campos voltam com o que foi digitado.
  const v = (campo: string, original?: string) => estado.valores?.[campo] ?? original;
  return (
    <form action={enviar} className="space-y-5">
      {i && (
        <>
          <input type="hidden" name="id" value={i.id} />
          <input type="hidden" name="versao" value={i.versao} />
        </>
      )}
      <fieldset className="space-y-3">
        <legend className="font-semibold">Instituição</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Nome curto" obrigatorio dica="Como aparece no Elo (ex.: Instituição Exemplo).">
            <input name="nome" required defaultValue={v('nome', i?.nome)} className={estiloEntrada} />
          </Campo>
          <Campo rotulo="Código" obrigatorio dica={i ? 'Não muda depois do cadastro.' : 'Minúsculas, sem espaço (ex.: instituicao-exemplo).'}>
            <input
              name="codigo"
              required
              defaultValue={v('codigo', i?.codigo)}
              readOnly={!!i}
              pattern="[a-z0-9_-]{2,40}"
              className={`${estiloEntrada} ${i ? 'bg-superficie-2 text-texto-suave' : ''}`}
            />
          </Campo>
        </div>
        <Campo rotulo="Razão social">
          <input name="nomeCompleto" defaultValue={v('nomeCompleto', i?.nomeCompleto !== i?.nome ? i?.nomeCompleto : '')} className={estiloEntrada} />
        </Campo>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="font-semibold">Acesso</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Domínio dos e-mails" dica="Obrigatório com a entrada pelo domínio ligada (ex.: instituicao.org.br).">
            <input name="dominio" defaultValue={v('dominio', i?.dominio)} placeholder="instituicao.org.br" className={estiloEntrada} />
          </Campo>
          <Campo
            rotulo="Entrada pelo domínio de e-mail"
            dica="Ligada: todo e-mail terminado em @<domínio> pode entrar. Desligada: só os e-mails cadastrados pela administração da instituição."
          >
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="entradaPorDominio"
                value="1"
                defaultChecked={estado.valores ? estado.valores.entradaPorDominio === '1' : i?.entradaPorDominio !== false}
                className="size-4"
              />
              Ligada
            </label>
          </Campo>
        </div>
        <Campo
          rotulo="Administradores iniciais"
          dica="Um e-mail por linha, de qualquer domínio (pode ser conta pessoal do Google). Entram mesmo antes da configuração inicial, para aplicar a atualização."
        >
          <textarea
            name="administradoresIniciais"
            rows={2}
            defaultValue={v('administradoresIniciais', i?.administradoresIniciais.join('\n'))}
            className={estiloEntrada}
          />
        </Campo>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="font-semibold">E-mail de envio</legend>
        <Campo
          rotulo="E-mail de envio"
          dica="Ex.: nao-responda@seudominio. De onde saem os avisos do Elo; precisa ser do domínio da instituição. Sem ele, o Elo não envia e-mail (os avisos dentro do Elo continuam)."
        >
          <input
            name="remetenteEmail"
            type="email"
            defaultValue={v('remetenteEmail', i?.remetenteEmail)}
            placeholder="nao-responda@instituicao.org.br"
            autoComplete="off"
            className={estiloEntrada}
          />
        </Campo>
        <p className="text-sm text-texto-suave">
          Sem e-mail de envio, os avisos aparecem só dentro do Elo. Instituições sem Google Workspace ficam assim. Quem administra o Google Workspace da instituição precisa autorizar o Elo uma vez (delegação no domínio). O roteiro está no guia de adesão.
        </p>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="font-semibold">Arquivos (opcional)</legend>
        <p className="text-sm text-texto-suave">
          Só para instituições com Google Workspace. Sem pasta, o Elo funciona normalmente, mas sem fotos, vídeos, currículos enviados e anexos. Dá para
          informar a pasta depois. A instituição cria um Drive compartilhado, inclui a conta de serviço do Elo como <strong>Gerente de conteúdo</strong> e envia o link da pasta. Cole-o
          aqui: ao salvar, o Elo confere a pasta e cria sozinho a pasta de anexos (fotos e vídeos). Os dados da instituição ficam no banco, não no Drive.
        </p>
        <input type="hidden" name="pasta_anterior" value={i?.pasta ?? ''} />
        <Campo rotulo="Link da pasta" dica="Pode colar o link copiado do Drive ou só o ID da pasta.">
          <input
            name="pasta"
            defaultValue={v('pasta', i?.pasta)}
            placeholder="https://drive.google.com/drive/folders/…"
            className={`${estiloEntrada} font-mono text-xs`}
          />
        </Campo>
        {i && (
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <span aria-hidden="true" className={i.planilhas.anexos ? 'text-sucesso' : 'text-texto-suave'}>
              {i.planilhas.anexos ? '✓' : '○'}
            </span>
            <span>Pasta de anexos: {i.planilhas.anexos ? 'criada' : 'será criada ao aplicar a atualização'}</span>
            {i.planilhas.anexos && (
              <a href={ENDERECO_DO_ARQUIVO(i.planilhas.anexos, 'pasta')} target="_blank" rel="noreferrer" className="text-destaque hover:underline">
                Abrir
              </a>
            )}
          </p>
        )}
      </fieldset>

      <Campo
        rotulo="Unidades iniciais"
        dica="Uma por linha, no formato codigo=Nome (ex.: sede=Sede). Usadas só na configuração inicial, quando a instituição ainda não tem unidades."
      >
        <textarea
          name="unidades"
          rows={2}
          defaultValue={v('unidades', i?.unidades.map((u) => `${u.codigo}=${u.nome}`).join('\n'))}
          className={`${estiloEntrada} font-mono text-xs`}
        />
      </Campo>

      {estado.erro && (
        <Aviso tipo="erro" titulo="A instituição não foi salva">
          {estado.erro}
        </Aviso>
      )}
      <BotaoEnviar enviando="Salvando…" className="w-full">
        {i ? 'Salvar alterações' : 'Cadastrar instituição'}
      </BotaoEnviar>
    </form>
  );
}
