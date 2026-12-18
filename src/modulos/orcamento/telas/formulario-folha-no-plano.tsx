'use client';

/** Escolha do Grupo de Contas e do Item que recebem a folha prevista (#403). O Item só lista os do Grupo escolhido. */
import { useState } from 'react';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { Campo, estiloEntrada } from '@/ui/campo';

export function FormularioFolhaNoPlano({
  acao, ano, grupos, itens, grupoInicial, itemInicial, linhaLida,
}: {
  acao: (f: FormData) => void | Promise<void>;
  ano: number;
  grupos: { id: string; nome: string }[];
  itens: { id: string; grupo_id: string; nome: string }[];
  grupoInicial: string;
  itemInicial: string;
  linhaLida: string;
}) {
  const [grupo, setGrupo] = useState(grupoInicial);
  const [item, setItem] = useState(itemInicial);
  const doGrupo = itens.filter((i) => i.grupo_id === grupo);
  const itemValido = doGrupo.some((i) => i.id === item) ? item : '';
  return (
    <form action={acao} className="max-w-xl space-y-4">
      <input type="hidden" name="ano" value={ano} />
      <input type="hidden" name="linha_lida" value={linhaLida} />
      <Campo rotulo="Grupo de Contas">
        <select name="grupo_id" value={grupo} onChange={(e) => setGrupo(e.target.value)} className={estiloEntrada}>
          <option value="">Linha automática (sem Grupo)</option>
          {grupos.map((g) => (
            <option key={g.id} value={g.id}>{g.nome}</option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Item contábil (opcional)" dica="Se o salário é lançado num Item, escolha o mesmo.">
        <select name="item_id" value={itemValido} onChange={(e) => setItem(e.target.value)} disabled={!grupo} className={estiloEntrada}>
          <option value="">{grupo ? 'Sem item' : 'Escolha o Grupo primeiro'}</option>
          {doGrupo.map((i) => (
            <option key={i.id} value={i.id}>{i.nome}</option>
          ))}
        </select>
      </Campo>
      <BotaoEnviar enviando="Salvando…" className="w-full sm:w-auto">Salvar</BotaoEnviar>
    </form>
  );
}
