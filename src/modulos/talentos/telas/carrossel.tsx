'use client';

import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Botao } from '@/ui/botao';

/** Carrossel acessível: não troca sozinho, tem botões, indicador em texto e setas do teclado. */
export function Carrossel({ imagens }: { imagens: { url: string; textoAlternativo: string }[] }) {
  const [i, setI] = useState(0);
  const n = imagens.length;
  if (n === 0) return null;
  const ir = (k: number) => setI((k + n) % n);
  const teclas = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') ir(i - 1);
    if (e.key === 'ArrowRight') ir(i + 1);
  };
  return (
    <div role="group" aria-roledescription="carrossel" aria-label="Imagens da instituição" tabIndex={0} onKeyDown={teclas} className="space-y-2 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
      <div className="aspect-[16/9] w-full overflow-hidden rounded-lg border border-borda bg-fundo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imagens[i].url} alt={imagens[i].textoAlternativo} className="h-full w-full object-cover" />
      </div>
      {n > 1 && (
        <div className="flex items-center justify-between gap-2">
          <Botao type="button" variante="secundario" onClick={() => ir(i - 1)}>Imagem anterior</Botao>
          <p className="text-sm text-texto-suave" aria-live="polite">Imagem {i + 1} de {n}</p>
          <Botao type="button" variante="secundario" onClick={() => ir(i + 1)}>Próxima imagem</Botao>
        </div>
      )}
    </div>
  );
}
