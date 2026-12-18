import { partesMoeda } from './formato';

/** Valor em reais dentro de tabela, em formato contábil: "R$" à esquerda, número à direita; negativo em vermelho. */
export function CelulaMoeda({ valor }: { valor: number }) {
  const { simbolo, numero } = partesMoeda(valor);
  return (
    <span className={`flex justify-between gap-3 ${valor < 0 ? 'text-erro' : ''}`}>
      <span>{simbolo}</span>
      <span>{numero}</span>
    </span>
  );
}
