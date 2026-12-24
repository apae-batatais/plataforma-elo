/** Números de impacto digitados à mão (#438): destaque simples, não é gráfico. Sem item, a seção some. */
export function NumerosDeImpacto({ itens }: { itens: { valor: string; legenda: string }[] }) {
  if (itens.length === 0) return null;
  return (
    <section className="space-y-3" aria-labelledby="numeros">
      <h2 id="numeros" className="text-xl font-semibold">A instituição em números</h2>
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {itens.map((n, k) => (
          <li key={k} className="rounded-lg border border-borda bg-superficie p-4">
            <span className="block text-3xl font-bold text-destaque">{n.valor}</span>
            <span className="sr-only">, </span>
            <span className="block text-sm text-texto-suave">{n.legenda}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
