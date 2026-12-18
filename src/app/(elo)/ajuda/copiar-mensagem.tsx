'use client';

import { useState } from 'react';
import { Botao } from '@/ui/botao';

/** Bloco com a mensagem-modelo e o botão que copia o texto (o botão não sai na impressão do manual). */
export function CopiarMensagem({ texto, children }: { texto: string; children: React.ReactNode }) {
  const [estado, setEstado] = useState<'parado' | 'copiada' | 'falhou'>('parado');
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setEstado('copiada');
      setTimeout(() => setEstado('parado'), 4000);
    } catch {
      setEstado('falhou');
    }
  }
  return (
    <div className="mt-3 space-y-3">
      <div className="space-y-2 rounded-cartao border border-borda bg-superficie-2 p-4 text-sm select-text print:break-inside-avoid">{children}</div>
      <div className="print:hidden">
        <Botao variante="secundario" onClick={copiar} className="w-full sm:w-auto">
          {estado === 'copiada' ? 'Copiada' : 'Copiar mensagem'}
        </Botao>
        <p role="status" className="mt-1 text-sm text-texto-suave">
          {estado === 'falhou' && 'Não foi possível copiar; selecione o texto e use Ctrl+C.'}
        </p>
      </div>
    </div>
  );
}
