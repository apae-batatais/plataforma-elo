import { EstadoVazio } from '@/ui/pagina';

export function Indisponivel() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-12">
      <EstadoVazio titulo="Esta página ainda não está disponível.">Volte mais tarde ou fale com a instituição.</EstadoVazio>
    </main>
  );
}
