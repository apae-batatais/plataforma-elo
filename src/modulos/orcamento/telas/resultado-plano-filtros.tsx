'use client';

/** Filtros do Resultado por plano de contas: aplicam sozinhos (envio por GET), sem botão "Filtrar". */
import { useRef } from 'react';
import { Campo, estiloEntrada } from '@/ui/campo';

export interface OpcaoColuna { chave: string; rotulo: string; area: string; tipo: 'area' | 'servico' }

export function FiltrosResultado({
  ano, de, ate, origem, uso, meses, colunas, escondidas, comColunas, erro,
}: {
  ano: number; de: string; ate: string; origem: string; uso: string;
  meses: { valor: string; rotulo: string }[];
  colunas: OpcaoColuna[]; escondidas: string[]; comColunas: boolean; erro?: string | null;
}) {
  const form = useRef<HTMLFormElement>(null);
  const enviar = () => form.current?.requestSubmit();
  // Os Grupos abertos vivem no endereço; leva-os junto ao filtrar.
  const levarAbertos = (e: React.FormEvent<HTMLFormElement>) => {
    const abertos = new URL(window.location.href).searchParams.get('abertos');
    const campo = e.currentTarget.elements.namedItem('abertos') as HTMLInputElement | null;
    if (campo) campo.value = abertos ?? '';
    if (campo && !abertos) campo.disabled = true;
  };
  const select = (nome: string, valor: string, opcoes: { valor: string; rotulo: string }[]) => (
    <select name={nome} defaultValue={valor} onChange={enviar} className={`${estiloEntrada} !mt-1`}>
      {opcoes.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
    </select>
  );
  return (
    <form ref={form} method="get" onSubmit={levarAbertos} className="print:hidden space-y-3">
      <input type="hidden" name="ano" value={ano} />
      <input type="hidden" name="abertos" defaultValue="" />
      <div className="flex flex-wrap items-end gap-3">
        <Campo rotulo="De" dica={`Dentro de ${ano}`}>{select('de', de, meses)}</Campo>
        <Campo rotulo="Até">{select('ate', ate, meses)}</Campo>
        <Campo rotulo="Origem">{select('origem', origem, [{ valor: '', rotulo: 'Todas' }, { valor: 'publica', rotulo: 'Pública' }, { valor: 'propria', rotulo: 'Própria' }])}</Campo>
        <Campo rotulo="Uso">{select('uso', uso, [{ valor: '', rotulo: 'Todos' }, { valor: 'livre', rotulo: 'Livre' }, { valor: 'restrita', rotulo: 'Restrita' }])}</Campo>
        <a href={`?ano=${ano}`} className="inline-flex min-h-11 items-center px-2 text-sm underline">Limpar filtros</a>
      </div>
      {erro && <p role="alert" className="text-sm font-semibold text-erro">{erro}</p>}
      {comColunas && (
        <details className="rounded-md border border-borda p-3">
          <summary className="min-h-11 cursor-pointer text-sm font-semibold leading-[2.75rem]">Colunas: áreas e serviços que aparecem</summary>
          <input type="hidden" name="colunas" value="1" />
          <p className="mb-2 text-sm text-texto-suave">Esconder uma coluna não muda os totais; só a tira da tela e da impressão.</p>
          <ul className="grid gap-1 sm:grid-cols-2">
            {colunas.map((c) => (
              <li key={c.chave} className={c.tipo === 'servico' ? 'pl-6' : 'font-semibold'}>
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" name="ver" value={c.chave} defaultChecked={!escondidas.includes(c.chave)} onChange={enviar} className="size-5" />
                  {c.rotulo}
                </label>
              </li>
            ))}
          </ul>
        </details>
      )}
    </form>
  );
}
