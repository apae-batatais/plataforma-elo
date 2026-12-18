'use client';

import { useActionState, useState } from 'react';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { LinkBotao } from '@/ui/botao';
import { Campo, estiloEntrada } from '@/ui/campo';
import { Aviso } from '@/ui/aviso';
import type { EstadoDoEditor } from '../acoes';

export interface LinhaDeCadastro {
  chave: string;
  nome: string;
  dica: string;
  extra?: { permissao: string; rotulo: string };
}

const NIVEIS = [
  { nivel: 'ler', rotulo: 'Ver' },
  { nivel: 'escrever', rotulo: 'Cadastrar e editar' },
  { nivel: 'excluir', rotulo: 'Encerrar e reativar' },
] as const;

export function EditorDePerfil({
  acao, codigo, versao, nomeInicial, descricaoInicial, marcadasIniciais, emUso, linhas, fixo,
}: {
  acao: (anterior: EstadoDoEditor, f: FormData) => Promise<EstadoDoEditor>;
  codigo: string | null;
  versao: number;
  nomeInicial: string;
  descricaoInicial: string;
  marcadasIniciais: string[];
  emUso: number;
  linhas: LinhaDeCadastro[];
  fixo: boolean;
}) {
  const [estado, enviar] = useActionState(acao, {} as EstadoDoEditor);
  const [nome, setNome] = useState(nomeInicial);
  const [descricao, setDescricao] = useState(descricaoInicial);
  const [marcadas, setMarcadas] = useState(() => new Set(marcadasIniciais));

  const alternar = (cadastro: string, nivel: (typeof NIVEIS)[number]['nivel']) => {
    const proximo = new Set(marcadas);
    const p = (n: string) => `core.${cadastro}.${n}`;
    if (proximo.has(p(nivel))) {
      // Desmarcar um nível desmarca os de cima.
      if (nivel === 'ler') ['ler', 'escrever', 'excluir'].forEach((n) => proximo.delete(p(n)));
      if (nivel === 'escrever') ['escrever', 'excluir'].forEach((n) => proximo.delete(p(n)));
      if (nivel === 'excluir') proximo.delete(p('excluir'));
    } else {
      // Marcar um nível marca os de baixo.
      proximo.add(p('ler'));
      if (nivel !== 'ler') proximo.add(p('escrever'));
      if (nivel === 'excluir') proximo.add(p('excluir'));
    }
    setMarcadas(proximo);
  };
  const simples = (permissao: string) => {
    const proximo = new Set(marcadas);
    if (!proximo.delete(permissao)) proximo.add(permissao);
    setMarcadas(proximo);
  };
  const retiradas = marcadasIniciais.filter((x) => !marcadas.has(x));
  const confirmarEnvio = (e: React.FormEvent<HTMLFormElement>) => {
    if (emUso > 0 && retiradas.length > 0 && !window.confirm(`Isto vale já para ${emUso} ${emUso === 1 ? 'pessoa que usa' : 'pessoas que usam'} este perfil. Salvar mesmo assim?`)) e.preventDefault();
  };
  const caixa = 'size-5 accent-[var(--cor-destaque,currentColor)]';

  return (
    <form action={enviar} onSubmit={confirmarEnvio} className="space-y-6">
      {codigo && <input type="hidden" name="codigo" value={codigo} />}
      <input type="hidden" name="versao" value={versao} />
      {[...marcadas].map((m) => <input key={m} type="hidden" name="permissao" value={m} />)}
      {estado.erro && <Aviso tipo="erro" titulo="Não foi possível salvar">{estado.erro}</Aviso>}
      <div className="grid gap-4 md:grid-cols-2">
        <Campo rotulo="Nome do perfil" obrigatorio dica="De 2 a 60 letras. Não pode repetir o nome de outro perfil.">
          <input name="nome" required minLength={2} maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} className={estiloEntrada} />
        </Campo>
        <Campo rotulo="Descrição" dica="Uma frase sobre quem usa este perfil (opcional).">
          <input name="descricao" value={descricao} onChange={(e) => setDescricao(e.target.value)} className={estiloEntrada} />
        </Campo>
      </div>

      <fieldset className="space-y-3">
        <legend className="text-lg font-semibold">Cadastros</legend>
        <p className="text-sm text-texto-suave">Marque o que o perfil pode fazer em cada cadastro. “Encerrar e reativar” nunca apaga de verdade: o registro fica guardado.</p>
        <ul className="space-y-3">
          {linhas.map((l) => (
            <li key={l.chave} className="rounded-cartao border border-borda bg-superficie p-4">
              <p className="font-semibold">{l.nome}</p>
              <p className="mb-2 text-sm text-texto-suave">{l.dica}</p>
              <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
                {NIVEIS.map((n) => (
                  <label key={n.nivel} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className={caixa} checked={marcadas.has(`core.${l.chave}.${n.nivel}`)} onChange={() => alternar(l.chave, n.nivel)} />
                    {n.rotulo}
                    <span className="sr-only"> em {l.nome}</span>
                  </label>
                ))}
              </div>
              {l.extra && (
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input type="checkbox" className={caixa} checked={marcadas.has(l.extra.permissao)} onChange={() => simples(l.extra!.permissao)} />
                  {l.extra.rotulo}
                </label>
              )}
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset className="rounded-cartao border border-borda bg-superficie p-4">
        <legend className="px-1 text-lg font-semibold">Administração de perfis</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className={caixa} checked={marcadas.has('core.perfis.gerenciar')} onChange={() => simples('core.perfis.gerenciar')} />
          Criar e editar perfis
        </label>
        <p className="mt-1 text-sm text-texto-suave">Quem tem isto pode mudar o que qualquer perfil pode fazer. Dê só a quem administra os acessos.</p>
      </fieldset>

      {fixo && <p className="text-sm text-texto-suave">Perfil fixo: dá para ajustar nome, descrição e permissões, mas ele não se encerra.</p>}
      <div className="flex flex-wrap gap-3">
        <BotaoEnviar enviando="Salvando…">Salvar perfil</BotaoEnviar>
        <LinkBotao href="/admin/perfis" variante="secundario">Cancelar</LinkBotao>
      </div>
    </form>
  );
}
