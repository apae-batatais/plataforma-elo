'use client';

/**
 * Formulário que mostra o erro da ação dentro dele, sem apagar o que a pessoa digitou.
 * A ação (de servidor) devolve `{ erro }` quando a regra recusa; em caso de sucesso ela
 * redireciona (e a janela fecha com a página). Usa onSubmit, e não o `action` do formulário,
 * porque o React limpa os campos de um formulário com `action` ao fim da ação.
 */
import { createContext, startTransition, useActionState, useContext, useEffect, useRef, type ComponentProps, type FormEvent } from 'react';
import { Aviso } from './aviso';

export type ResultadoAcao = { erro?: string } | void;
export type AcaoComErro = (f: FormData) => ResultadoAcao | Promise<ResultadoAcao>;

/** Diz aos botões de envio de dentro se a ação está em andamento. */
export const ContextoEnvio = createContext(false);
export const useEnviando = () => useContext(ContextoEnvio);

/** Estado e envio compartilhados pelo formulário e pela janela de confirmação. */
export function useAcaoComErro(acao: AcaoComErro) {
  const [estado, enviar, enviando] = useActionState<{ erro?: string }, FormData>(async (_, f) => (await acao(f)) ?? {}, {});
  const aviso = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Leva o foco ao aviso (e a tela até ele): quem usa teclado ou leitor de tela chega direto à mensagem.
    if (estado.erro) aviso.current?.focus();
  }, [estado]);
  const aoEnviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const dados = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => enviar(dados));
  };
  return { erro: estado.erro, enviando, aoEnviar, aviso };
}

export function AvisoDeErro({ erro, aviso }: { erro?: string; aviso: React.RefObject<HTMLDivElement | null> }) {
  if (!erro) return null;
  return (
    <div ref={aviso} tabIndex={-1} className="basis-full outline-none">
      <Aviso tipo="erro" titulo="Não foi possível concluir">
        {erro}
      </Aviso>
    </div>
  );
}

export function FormularioComErro({ acao, children, ...resto }: { acao: AcaoComErro } & Omit<ComponentProps<'form'>, 'action' | 'onSubmit'>) {
  const { erro, enviando, aoEnviar, aviso } = useAcaoComErro(acao);
  return (
    <form {...resto} onSubmit={aoEnviar}>
      <ContextoEnvio.Provider value={enviando}>
        {children}
        <AvisoDeErro erro={erro} aviso={aviso} />
      </ContextoEnvio.Provider>
    </form>
  );
}
