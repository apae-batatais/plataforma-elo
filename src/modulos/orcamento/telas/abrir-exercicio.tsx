'use client';

/** Botão e janela para abrir o exercício de um ano escolhido (anterior, atual ou seguinte). */
import { useId, useRef, useState } from 'react';
import { Botao } from '@/ui/botao';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { Campo, estiloEntrada } from '@/ui/campo';
import { Aviso } from '@/ui/aviso';

export function AbrirExercicio({
  anos,
  padrao,
  acao,
  rotulo = 'Abrir exercício…',
  variante = 'fantasma',
  pequeno = true,
}: {
  anos: { ano: number; retroativo: boolean }[];
  padrao: number;
  acao: (f: FormData) => void | Promise<void>;
  rotulo?: string;
  variante?: 'fantasma' | 'secundario' | 'primario';
  pequeno?: boolean;
}) {
  const janela = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const [ano, setAno] = useState(anos.some((a) => a.ano === padrao) ? padrao : (anos[0]?.ano ?? padrao));
  if (anos.length === 0) return null;
  const escolhido = anos.find((a) => a.ano === ano) ?? anos[0];
  return (
    <>
      <Botao variante={variante} className={pequeno ? '!min-h-8 !px-3 !py-1 !text-sm' : ''} onClick={() => janela.current?.showModal()}>
        {rotulo}
      </Botao>
      <dialog
        ref={janela}
        aria-labelledby={idTitulo}
        className="m-auto w-[min(32rem,calc(100vw-2rem))] whitespace-normal rounded-cartao border border-borda bg-superficie p-0 text-left font-normal text-texto shadow-2xl backdrop:bg-black/40"
      >
        <form action={acao} className="space-y-4 p-6">
          <h2 id={idTitulo} className="text-lg font-bold">
            Abrir um exercício
          </h2>
          <div className="space-y-2 text-texto-suave">
            <p>O exercício abre em elaboração, vazio. Você poderá lançar despesas e receitas e depois a Diretoria aprova.</p>
            <p>Se escolher um ano que já passou, ele serve para registrar o que já aconteceu; abrir não muda o Ano da folha dos Parâmetros.</p>
            <p>Um exercício aberto não pode ser desfeito.</p>
          </div>
          <Campo rotulo="Ano">
            <select name="ano" value={ano} onChange={(e) => setAno(Number(e.target.value))} className={estiloEntrada} autoFocus>
              {anos.map((a) => (
                <option key={a.ano} value={a.ano}>
                  {a.retroativo ? `${a.ano} (ano que já passou)` : a.ano}
                </option>
              ))}
            </select>
          </Campo>
          {escolhido.retroativo && <Aviso tipo="atencao">O ano {escolhido.ano} já passou. Confira se é isso mesmo antes de abrir.</Aviso>}
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Botao variante="secundario" onClick={() => janela.current?.close()}>
              Cancelar
            </Botao>
            <BotaoEnviar variante="primario" enviando="Abrindo…">
              Abrir exercício {escolhido.ano}
            </BotaoEnviar>
          </div>
        </form>
      </dialog>
    </>
  );
}
