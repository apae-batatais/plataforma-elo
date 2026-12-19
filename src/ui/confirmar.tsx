'use client';

/**
 * Ações sem volta (desativar acesso, retirar perfil, registrar desligamento)
 * pedem confirmação numa janela que explica a consequência.
 */
import Link from 'next/link';
import { useId, useRef, type ReactNode } from 'react';
import { Botao, type Variante } from './botao';
import { BotaoEnviar } from './botao-enviar';
import { AvisoDeErro, ContextoEnvio, useAcaoComErro, type AcaoComErro } from './formulario-com-erro';

export function FormularioConfirmado({
  acao,
  campos,
  rotulo,
  titulo,
  mensagem,
  confirmar,
  variante = 'perigo',
  pequeno,
  perigoso = true,
  rotuloAcessivel,
  bloqueio,
  children,
}: {
  acao: AcaoComErro;
  campos?: Record<string, string | number>;
  rotulo: ReactNode;
  titulo: string;
  mensagem: ReactNode;
  confirmar: string;
  variante?: Variante;
  pequeno?: boolean;
  /** A confirmação é uma ação sem volta (botão vermelho)? */
  perigoso?: boolean;
  /** Nome do botão para leitores de tela, quando o rótulo é só um ícone. */
  rotuloAcessivel?: string;
  /**
   * Quando a ação já se sabe impossível: texto do motivo. O ícone aparece apagado (continua clicável,
   * para funcionar no celular e no teclado) e a janela só explica, com "Entendi"; não há ação.
   */
  bloqueio?: { motivo: string; resumo: string; ligacao?: { href: string; rotulo: string } };
  /** Campos visíveis do formulário (ex.: data), mostrados dentro da janela. */
  children?: ReactNode;
}) {
  const janela = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const { erro, enviando, aoEnviar, aviso } = useAcaoComErro(acao);
  return (
    <>
      <Botao
        variante={variante}
        className={`${pequeno && !variante.startsWith('icone') ? '!min-h-8 !px-3 !py-1 !text-sm' : ''}${bloqueio ? ' !text-texto-suave opacity-60 hover:!bg-transparent hover:!text-texto-suave' : ''}`}
        aria-label={rotuloAcessivel}
        title={bloqueio ? bloqueio.resumo : rotuloAcessivel}
        data-bloqueado={bloqueio ? 'true' : undefined}
        onClick={() => janela.current?.showModal()}
      >
        {rotulo}
      </Botao>
      <dialog
        ref={janela}
        aria-labelledby={idTitulo}
        className="m-auto w-[min(32rem,calc(100vw-2rem))] whitespace-normal rounded-cartao border border-borda bg-superficie p-0 text-left font-normal text-texto shadow-2xl backdrop:bg-black/40"
      >
        {bloqueio ? (
          <div className="space-y-4 p-6">
            <h2 id={idTitulo} className="text-lg font-bold">
              {titulo}
            </h2>
            <div className="text-texto-suave">{bloqueio.motivo}</div>
            {bloqueio.ligacao && (
              <p>
                <Link href={bloqueio.ligacao.href} className="font-semibold underline">
                  {bloqueio.ligacao.rotulo}
                </Link>
              </p>
            )}
            <div className="flex justify-end pt-2">
              <Botao variante="primario" onClick={() => janela.current?.close()}>
                Entendi
              </Botao>
            </div>
          </div>
        ) : (
          <form onSubmit={aoEnviar} className="space-y-4 p-6">
            <ContextoEnvio.Provider value={enviando}>
            {Object.entries(campos ?? {}).map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
            <h2 id={idTitulo} className="text-lg font-bold">
              {titulo}
            </h2>
            <div className="text-texto-suave">{mensagem}</div>
            {children}
            <AvisoDeErro erro={erro} aviso={aviso} />
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Botao variante="secundario" onClick={() => janela.current?.close()}>
                Cancelar
              </Botao>
              <BotaoEnviar variante={perigoso ? 'perigo' : 'primario'} enviando="Registrando…">
                {confirmar}
              </BotaoEnviar>
            </div>
            </ContextoEnvio.Provider>
          </form>
        )}
      </dialog>
    </>
  );
}
