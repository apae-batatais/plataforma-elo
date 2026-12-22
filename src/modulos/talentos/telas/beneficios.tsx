/** Benefícios de trabalhar na instituição (#438): lista de texto curto. Sem item, a seção some. */
export function Beneficios({ itens }: { itens: string[] }) {
  if (itens.length === 0) return null;
  return (
    <section className="space-y-3" aria-labelledby="beneficios">
      <h2 id="beneficios" className="text-xl font-semibold">Benefícios de trabalhar aqui</h2>
      <ul className="grid list-disc gap-x-8 gap-y-1 pl-5 sm:grid-cols-2">
        {itens.map((b, k) => (
          <li key={k}>{b}</li>
        ))}
      </ul>
    </section>
  );
}
