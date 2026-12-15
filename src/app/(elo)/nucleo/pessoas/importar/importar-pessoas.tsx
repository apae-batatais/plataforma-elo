'use client';

/**
 * Importação de pessoas em três passos: 1. enviar o .xlsx; 2. conferir as colunas (DE-PARA);
 * 3. ler o relatório e cadastrar. Nada é gravado antes do botão "Cadastrar". O arquivo não fica guardado:
 * a tela o reenvia a cada passo.
 */
import Link from 'next/link';
import { useMemo, useState, useTransition } from 'react';
import { CAMPOS_PESSOA, type AnaliseDePessoas, type MapeamentoPessoas, type SituacaoDaLinha } from '@/nucleo/pessoas/campos-importacao-tela';
import { sugerirColunas, type AbaResumida } from '@/nucleo/importacao/planilha';
import { Aviso } from '@/ui/aviso';
import { Botao, LinkBotao } from '@/ui/botao';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { Campo, estiloEntrada } from '@/ui/campo';
import { FormularioConfirmado } from '@/ui/confirmar';
import { NumeroQueConta } from '@/ui/numero-que-conta';
import { Etiqueta, tabela } from '@/ui/pagina';
import type { RespostaAnalise, RespostaArquivo, RespostaGravacao } from './acoes';

type Props = {
  lerArquivo: (f: FormData) => Promise<RespostaArquivo>;
  analisar: (f: FormData) => Promise<RespostaAnalise>;
  importar: (f: FormData) => Promise<RespostaGravacao>;
  maximo: number;
};

const SITUACOES: Record<SituacaoDaLinha, { rotulo: string; tipo: 'sucesso' | 'neutro' | 'atencao' | 'erro'; ordem: number }> = {
  problema: { rotulo: 'Com problema', tipo: 'erro', ordem: 0 },
  mesma_pessoa: { rotulo: 'Pode ser a mesma pessoa', tipo: 'atencao', ordem: 1 },
  repetida: { rotulo: 'Repetida no arquivo', tipo: 'neutro', ordem: 2 },
  ja_cadastrada: { rotulo: 'Já está no cadastro', tipo: 'neutro', ordem: 3 },
  entra: { rotulo: 'Entra', tipo: 'sucesso', ordem: 4 },
};

/** Colunas da linha de cabeçalho escolhida, com até três exemplos de baixo. */
function colunasDe(aba: AbaResumida | undefined, cabecalho: number) {
  if (!aba) return [];
  const cab = aba.linhas[cabecalho - 1] ?? [];
  return cab
    .map((titulo, j) => ({ j, titulo, exemplos: aba.linhas.slice(cabecalho, cabecalho + 3).map((l) => l[j] ?? '').filter(Boolean) }))
    .filter((c) => c.titulo);
}

const letra = (j: number): string => (j < 26 ? String.fromCharCode(65 + j) : letra(Math.floor(j / 26) - 1) + letra(j % 26));

export function ImportarPessoas({ lerArquivo, analisar, importar, maximo }: Props) {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [leitura, setLeitura] = useState<{ abas: AbaResumida[]; sugestao: MapeamentoPessoas | null } | null>(null);
  const [aba, setAba] = useState('');
  const [cabecalho, setCabecalho] = useState(1);
  const [colunas, setColunas] = useState<Partial<Record<string, number>>>({});
  const [analise, setAnalise] = useState<AnaliseDePessoas | null>(null);
  const [marcadas, setMarcadas] = useState<Set<number>>(new Set());
  const [filtro, setFiltro] = useState<SituacaoDaLinha | ''>('');
  const [erro, setErro] = useState('');
  const [resultado, setResultado] = useState<RespostaGravacao['resultado'] | null>(null);
  const [ocupado, iniciar] = useTransition();

  const abaAtual = leitura?.abas.find((a) => a.nome === aba);
  const opcoes = useMemo(() => colunasDe(abaAtual, cabecalho), [abaAtual, cabecalho]);

  const comArquivo = (extra: Record<string, string> = {}) => {
    const f = new FormData();
    f.set('arquivo', arquivo!);
    for (const [k, v] of Object.entries(extra)) f.set(k, v);
    return f;
  };

  function aoEnviarArquivo(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const escolhido = (new FormData(e.currentTarget).get('arquivo') as File | null) ?? null;
    if (!escolhido || escolhido.size === 0) return setErro('Escolha o arquivo .xlsx com a lista de pessoas.');
    setErro('');
    setArquivo(escolhido);
    const f = new FormData();
    f.set('arquivo', escolhido);
    iniciar(async () => {
      const r = await lerArquivo(f);
      if (r.erro || !r.abas) return setErro(r.erro ?? 'Não foi possível ler o arquivo.');
      const s = r.sugestao;
      setLeitura({ abas: r.abas, sugestao: s ?? null });
      setAba(s?.aba ?? r.abas[0].nome);
      setCabecalho(s?.cabecalho ?? r.abas[0].cabecalhoSugerido);
      setColunas(s?.colunas ?? {});
    });
  }

  function refazerSugestao(novaAba: string, novoCabecalho: number) {
    const a = leitura?.abas.find((x) => x.nome === novaAba);
    setColunas(sugerirColunas(a?.linhas[novoCabecalho - 1] ?? [], CAMPOS_PESSOA));
  }

  function conferir() {
    setErro('');
    if (colunas.nome === undefined) return setErro('Escolha a coluna do nome.');
    iniciar(async () => {
      const r = await analisar(comArquivo({ mapeamento: JSON.stringify({ aba, cabecalho, colunas } satisfies MapeamentoPessoas) }));
      if (r.erro || !r.analise) return setErro(r.erro ?? 'Não foi possível conferir as pessoas.');
      setAnalise(r.analise);
      setMarcadas(new Set());
      setFiltro('');
    });
  }

  async function cadastrar(f: FormData) {
    const r = await importar(f);
    if (r.erro) setErro(r.erro);
    if (r.resultado) setResultado(r.resultado);
  }

  const voltarAoInicio = () => {
    setLeitura(null);
    setAnalise(null);
    setArquivo(null);
    setResultado(null);
    setErro('');
  };

  const mensagemDeErro = erro && (
    <div className="mb-4">
      <Aviso tipo="erro" titulo="Não foi possível continuar">
        {erro}
      </Aviso>
    </div>
  );

  // Gravou, mas alguma linha ficou de fora: mostra o motivo.
  if (resultado) {
    return (
      <section aria-labelledby="t-resultado" className="space-y-4">
        <h2 id="t-resultado" className="text-lg font-bold">
          {resultado.cadastradas} {resultado.cadastradas === 1 ? 'pessoa cadastrada' : 'pessoas cadastradas'}; {resultado.deFora.length} não {resultado.deFora.length === 1 ? 'foi cadastrada' : 'foram cadastradas'}
        </h2>
        <Aviso tipo="atencao" titulo="Linhas que ficaram de fora">
          <ul className="list-disc pl-5">
            {resultado.deFora.map((x) => (
              <li key={x.linha}>
                Linha {x.linha}: {x.motivo}
              </li>
            ))}
          </ul>
          <p className="mt-2">Enviar o mesmo arquivo de novo é seguro: quem já foi cadastrado aparece como &quot;Já está no cadastro&quot;.</p>
        </Aviso>
        <LinkBotao href="/nucleo/pessoas?ok=Importa%C3%A7%C3%A3o%20conclu%C3%ADda.">Ir para Pessoas</LinkBotao>
      </section>
    );
  }

  // Passo 3 · relatório
  if (analise) {
    const { resumo, linhas, proposta } = analise;
    const aCadastrar = resumo.entram + marcadas.size;
    const visiveis = linhas.filter((l) => !filtro || l.situacao === filtro).sort((a, b) => SITUACOES[a.situacao].ordem - SITUACOES[b.situacao].ordem || a.linha - b.linha);
    const botao =
      aCadastrar > 0 ? (
        <FormularioConfirmado
          acao={cadastrar}
          campos={{ proposta: JSON.stringify({ ...proposta, outraPessoa: [...marcadas] }) }}
          rotulo={`Cadastrar ${aCadastrar} ${aCadastrar === 1 ? 'pessoa' : 'pessoas'}`}
          variante="primario"
          perigoso={false}
          titulo={`Cadastrar ${aCadastrar} ${aCadastrar === 1 ? 'pessoa' : 'pessoas'}?`}
          mensagem="Vamos cadastrar as pessoas com os dados básicos, sem papel de serviço e sem vínculo. Não há botão de desfazer em lote; cada pessoa pode ser corrigida depois na sua janela."
          confirmar="Cadastrar"
        />
      ) : (
        <p className="font-semibold">Nenhuma pessoa nova para cadastrar.</p>
      );
    return (
      <section aria-labelledby="t-relatorio" className="space-y-5">
        <h2 id="t-relatorio" className="sr-only">
          Relatório antes de gravar
        </h2>
        {mensagemDeErro}
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ['Entram', resumo.entram],
              ['Já estão no cadastro', resumo.jaCadastradas],
              ['Podem ser a mesma pessoa', resumo.mesmaPessoa],
              ['Com problema', resumo.problemas],
            ] as const
          ).map(([rotulo, n]) => (
            <div key={rotulo} className="rounded-cartao border border-borda bg-superficie p-4">
              <dt className="text-sm text-texto-suave">{rotulo}</dt>
              <dd className="text-3xl font-bold">
                <NumeroQueConta texto={String(n)} />
              </dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-center gap-3">
          <p>Nada foi gravado ainda.</p>
          {botao}
          <Botao variante="secundario" onClick={() => setAnalise(null)}>
            Voltar
          </Botao>
        </div>
        <div className="max-w-xs">
          <Campo rotulo="Mostrar">
            <select value={filtro} onChange={(e) => setFiltro(e.target.value as SituacaoDaLinha | '')} className={estiloEntrada}>
              <option value="">Tudo (problemas primeiro)</option>
              {(Object.keys(SITUACOES) as SituacaoDaLinha[]).map((s) => (
                <option key={s} value={s}>
                  {SITUACOES[s].rotulo}
                </option>
              ))}
            </select>
          </Campo>
        </div>
        <div className={`${tabela.moldura} ${linhas.length > 50 ? 'max-h-[32rem] overflow-y-auto' : ''}`}>
          <table className={tabela.tabela}>
            <caption className="sr-only">Pessoas do arquivo e o que acontece com cada uma</caption>
            <thead className={`${tabela.cabeca} sticky top-0`}>
              <tr>
                <th scope="col" className={tabela.th}>Linha do arquivo</th>
                <th scope="col" className={tabela.th}>Nome</th>
                <th scope="col" className={tabela.th}>CPF</th>
                <th scope="col" className={tabela.th}>Situação</th>
                <th scope="col" className={tabela.th}>O que fazer</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((l) => (
                <tr key={l.linha} className={tabela.linha}>
                  <td className={`${tabela.td} ${tabela.numero}`}>{l.linha}</td>
                  <td className={tabela.td}>{l.nome || '(sem nome)'}</td>
                  <td className={`${tabela.td} whitespace-nowrap`}>{l.cpf}</td>
                  <td className={tabela.td}>
                    <Etiqueta tipo={SITUACOES[l.situacao].tipo}>{SITUACOES[l.situacao].rotulo}</Etiqueta>
                  </td>
                  <td className={tabela.td}>
                    {l.oQueFazer}
                    {l.situacao === 'mesma_pessoa' && (
                      <label className="mt-1 flex items-center gap-2 font-semibold">
                        <input
                          type="checkbox"
                          className="size-5"
                          checked={marcadas.has(l.linha)}
                          onChange={(e) =>
                            setMarcadas((antes) => {
                              const novo = new Set(antes);
                              if (e.target.checked) novo.add(l.linha);
                              else novo.delete(l.linha);
                              return novo;
                            })
                          }
                        />
                        É outra pessoa, cadastrar
                      </label>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {linhas.length > 50 && aCadastrar > 0 && <div>{botao}</div>}
      </section>
    );
  }

  // Passo 2 · conferir as colunas
  if (leitura) {
    return (
      <section aria-labelledby="t-colunas" className="space-y-5">
        <h2 id="t-colunas" className="text-lg font-bold">
          Conferir as colunas
        </h2>
        <p className="text-texto-suave">Encontramos estas colunas. Confira se cada campo está ligado à coluna certa.</p>
        {mensagemDeErro}
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Aba">
            <select
              value={aba}
              onChange={(e) => {
                const a = leitura.abas.find((x) => x.nome === e.target.value)!;
                setAba(a.nome);
                setCabecalho(a.cabecalhoSugerido);
                refazerSugestao(a.nome, a.cabecalhoSugerido);
              }}
              className={estiloEntrada}
            >
              {leitura.abas.map((a) => (
                <option key={a.nome} value={a.nome}>
                  {a.nome}
                </option>
              ))}
            </select>
          </Campo>
          <Campo rotulo="Linha do cabeçalho" dica="Número da linha onde estão os títulos das colunas.">
            <input
              type="number"
              min={1}
              max={Math.min(abaAtual?.linhas.length ?? 15, 15)}
              value={cabecalho}
              onChange={(e) => {
                const n = Math.max(1, Number(e.target.value) || 1);
                setCabecalho(n);
                refazerSugestao(aba, n);
              }}
              className={estiloEntrada}
            />
          </Campo>
        </div>
        <div className="space-y-3">
          {CAMPOS_PESSOA.map((campo) => {
            const escolhida = colunas[campo.chave];
            const exemplos = opcoes.find((o) => o.j === escolhida)?.exemplos ?? [];
            return (
              <div key={campo.chave} className="rounded-cartao border border-borda bg-superficie p-3 sm:grid sm:grid-cols-2 sm:gap-4">
                <Campo rotulo={campo.rotulo} obrigatorio={campo.obrigatorio} dica={campo.dica}>
                  <select
                    value={escolhida ?? ''}
                    onChange={(e) =>
                      setColunas((c) => {
                        const novo = { ...c };
                        if (e.target.value === '') delete novo[campo.chave];
                        else {
                          const j = Number(e.target.value);
                          // Uma coluna não vale para dois campos.
                          for (const k of Object.keys(novo)) if (novo[k] === j) delete novo[k];
                          novo[campo.chave] = j;
                        }
                        return novo;
                      })
                    }
                    className={estiloEntrada}
                  >
                    <option value="">Não importar este campo</option>
                    {opcoes.map((o) => (
                      <option key={o.j} value={o.j}>
                        {o.titulo} (coluna {letra(o.j)})
                      </option>
                    ))}
                  </select>
                </Campo>
                <p className="mt-2 text-sm text-texto-suave sm:mt-0 sm:self-end">{exemplos.length ? `Exemplos: ${exemplos.join(' · ')}` : 'Sem exemplo.'}</p>
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          <Botao onClick={conferir} disabled={ocupado} aria-busy={ocupado || undefined}>
            {ocupado ? 'Conferindo…' : 'Conferir pessoas'}
          </Botao>
          <Botao variante="secundario" onClick={voltarAoInicio} disabled={ocupado}>
            Voltar
          </Botao>
        </div>
      </section>
    );
  }

  // Passo 1 · enviar o arquivo
  return (
    <form onSubmit={aoEnviarArquivo} className="space-y-4" aria-labelledby="t-enviar">
      <h2 id="t-enviar" className="sr-only">
        Enviar o arquivo
      </h2>
      {mensagemDeErro}
      <Campo rotulo="Arquivo (.xlsx)" obrigatorio dica={`Até 5 MB e ${maximo} pessoas.`}>
        <input type="file" name="arquivo" accept=".xlsx" required className={estiloEntrada} />
      </Campo>
      <div className="flex flex-wrap items-center gap-3">
        <BotaoEnviar pendente={ocupado} enviando="Lendo o arquivo…">
          Continuar
        </BotaoEnviar>
        <Link href="/nucleo/pessoas" className="text-sm text-destaque hover:underline">
          Voltar para Pessoas
        </Link>
      </div>
    </form>
  );
}
