/** Depoimentos de quem trabalha na instituição (#438): texto simples, sem foto. Sem item, a seção some. */
export function Depoimentos({ itens }: { itens: { nome: string; cargo: string; texto: string }[] }) {
  if (itens.length === 0) return null;
  return (
    <section className="space-y-3" aria-labelledby="depoimentos">
      <h2 id="depoimentos" className="text-xl font-semibold">Quem trabalha aqui conta</h2>
      <ul className="grid gap-4 lg:grid-cols-3">
        {itens.map((d, k) => (
          <li key={k}>
            <figure className="h-full space-y-3 rounded-lg border border-borda bg-superficie p-4">
              <blockquote className="text-texto">“{d.texto}”</blockquote>
              <figcaption className="text-sm">
                <span className="block font-semibold">{d.nome}</span>
                <span className="block text-texto-suave">{d.cargo}</span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
