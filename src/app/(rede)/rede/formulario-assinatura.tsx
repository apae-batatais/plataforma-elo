'use client';

/**
 * Plano e cobrança de uma instituição (ADR-048). Em caso de erro, a mensagem aparece aqui e nada do que foi digitado se perde.
 * Ao tirar apps (plano mais baixo ou complemento), a página avisa antes quais deixam de aparecer.
 */
import { useActionState, useState } from 'react';
import { Aviso } from '@/ui/aviso';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { Campo, estiloEntrada } from '@/ui/campo';
import { APPS_DO_PLANO, appsQueSaem, CICLOS, COMPLEMENTOS, NOME_DO_APP, NOME_DO_CICLO, NOME_DO_PLANO, PLANOS, type Complemento, type Plano } from '@/nucleo/rede/planos';

type Estado = { erro?: string; valores?: Record<string, string> };
type Acao = (estado: Estado, f: FormData) => Promise<Estado>;

export interface AssinaturaAtual {
  plano: Plano;
  ciclo: string;
  complementos: Complemento[];
  contatoCobranca: string;
  observacao: string | null;
}

export function FormularioAssinatura({ acao, codigo, atual }: { acao: Acao; codigo: string; atual?: AssinaturaAtual }) {
  const [estado, enviar] = useActionState(acao, {});
  const v = (campo: string, original?: string) => estado.valores?.[campo] ?? original;
  const [plano, setPlano] = useState<Plano>((v('plano', atual?.plano) as Plano) || 'basico');
  const [complementos, setComplementos] = useState<Complemento[]>(atual?.complementos ?? []);
  const saem = atual ? appsQueSaem(atual, { plano, complementos }) : [];
  return (
    <form action={enviar} className="space-y-4">
      <input type="hidden" name="codigo" value={codigo} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo rotulo="Plano" obrigatorio>
          <select name="plano" required value={plano} onChange={(e) => setPlano(e.target.value as Plano)} className={estiloEntrada}>
            {PLANOS.map((p) => (
              <option key={p} value={p}>
                {NOME_DO_PLANO[p]}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Ciclo" obrigatorio dica="Mensal: 30 dias por pagamento. Anual: 1 ano.">
          <select name="ciclo" required defaultValue={v('ciclo', atual?.ciclo) ?? 'mensal'} className={estiloEntrada}>
            {CICLOS.map((c) => (
              <option key={c} value={c}>
                {NOME_DO_CICLO[c]}
              </option>
            ))}
          </select>
        </Campo>
      </div>
      <p className="text-sm text-texto-suave">
        Apps do plano {NOME_DO_PLANO[plano]}: Núcleo (sempre incluso), {APPS_DO_PLANO[plano].map((a) => NOME_DO_APP[a]).join(', ')}.
      </p>
      <fieldset className="space-y-1">
        <legend className="text-sm font-semibold">Complementos</legend>
        <p className="text-sm text-texto-suave">Apps para quem atende e avalia pessoas. Valem em qualquer plano e são pagos à parte.</p>
        {COMPLEMENTOS.map((c) => (
          <label key={c} className="flex min-h-10 items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="complementos"
              value={c}
              checked={complementos.includes(c)}
              onChange={(e) => setComplementos(e.target.checked ? [...complementos, c] : complementos.filter((x) => x !== c))}
            />
            {NOME_DO_APP[c]}
          </label>
        ))}
      </fieldset>
      <Campo rotulo="E-mail para avisos de cobrança" obrigatorio dica="Quem recebe o aviso de vencimento.">
        <input name="contatoCobranca" type="email" required defaultValue={v('contatoCobranca', atual?.contatoCobranca)} autoComplete="off" className={estiloEntrada} />
      </Campo>
      <Campo rotulo="Observação" dica="Texto livre, sem dados de pessoas.">
        <textarea name="observacao" rows={2} defaultValue={v('observacao', atual?.observacao ?? '')} className={estiloEntrada} />
      </Campo>
      {saem.length > 0 && (
        <Aviso tipo="atencao" titulo="Estes apps deixam de aparecer para a instituição">
          {saem.map((a) => NOME_DO_APP[a]).join(', ')}. Os dados continuam guardados; se o plano voltar, tudo volta.
        </Aviso>
      )}
      {estado.erro && (
        <Aviso tipo="erro" titulo="O plano não foi salvo">
          {estado.erro}
        </Aviso>
      )}
      <BotaoEnviar enviando="Salvando…" className="w-full">
        Salvar plano e cobrança
      </BotaoEnviar>
    </form>
  );
}
