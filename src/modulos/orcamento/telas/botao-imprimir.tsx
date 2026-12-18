'use client';

import { Botao } from '@/ui/botao';

export function BotaoImprimir() {
  return (
    <Botao type="button" className="print:hidden" onClick={() => window.print()}>
      Imprimir
    </Botao>
  );
}
