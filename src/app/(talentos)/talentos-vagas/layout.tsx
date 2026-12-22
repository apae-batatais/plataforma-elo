import type { Metadata } from 'next';
import { ScriptTema } from '@/ui/tema-script';
import '../../globals.css';

export const metadata: Metadata = { title: { default: 'Elo · Talentos', template: '%s · Elo' } };
export const dynamic = 'force-dynamic';

/** Área pública do candidato (ADR-041): layout próprio, sem a casca de colaborador. */
export default function LayoutTalentos({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <ScriptTema />
        {children}
      </body>
    </html>
  );
}
