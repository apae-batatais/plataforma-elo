'use client';

import { useState } from 'react';
import { Botao } from '@/ui/botao';

/** Compartilha o endereço da página pública: abre o compartilhar do aparelho ou copia o link. */
export function Compartilhar({ caminho, rotulo = 'Compartilhar' }: { caminho: string; rotulo?: string }) {
  const [aviso, setAviso] = useState('');
  async function compartilhar() {
    const url = new URL(caminho, window.location.origin).toString();
    try {
      if (navigator.share) await navigator.share({ url });
      else {
        await navigator.clipboard.writeText(url);
        setAviso('Link copiado');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setAviso('Não foi possível copiar o link. Copie o endereço da página pública.');
    }
  }
  return (
    <>
      <Botao type="button" variante="secundario" onClick={compartilhar}>{rotulo}</Botao>
      <span role="status" className="text-sm text-texto-suave">{aviso}</span>
    </>
  );
}
