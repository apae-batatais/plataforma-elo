'use client';

/**
 * Campos de uma fonte (usados no novo termo e em "Adicionar fonte").
 * Cronograma em tabela de mês e valor e plano de aplicação em tabela com contrapartida (#407, regras 29 a 35).
 * As contas (divisão em partes iguais, modo, conferência) vêm do domínio; aqui só se mostra e se coleta.
 */
import { useEffect, useRef, useState } from 'react';
import { Aviso } from '@/ui/aviso';
import { Botao, pequeno } from '@/ui/botao';
import { Campo, estiloEntrada } from '@/ui/campo';
import { dinheiro, dividirEmPartesIguais, mesesEntre, nomeMes, valorInicialDaFonte } from '../dominio/termos';

const CATEGORIAS_SUGERIDAS = ['Pessoal', 'Administrativas', 'Utilidades públicas', 'Material de consumo', 'Serviços de terceiros'];

/** Converte o que a pessoa digitou ("1.000,50") em número; vazio ou inválido vira null. */
const paraNumero = (t: string): number | null => {
  const limpo = t.trim().replace(/\./g, '').replace(',', '.');
  if (!limpo) return null;
  const n = Number(limpo);
  return Number.isFinite(n) ? n : null;
};

const proximoMes = (m: string): string => {
  if (!m) return '';
  const [a, mm] = m.split('-').map(Number);
  return mm === 12 ? `${a + 1}-01` : `${a}-${String(mm + 1).padStart(2, '0')}`;
};

interface LinhaParcela {
  chave: number;
  mes: string;
  valor: string;
}
interface LinhaCategoria {
  chave: number;
  nome: string;
  valor: string;
  contrapartida: string;
}

export interface VigenciaDoTermo {
  inicio: string;
  fim: string;
  /** Soma das vagas custeadas dos serviços do termo. */
  vagasCusteadas: number;
}

const estiloCelula = `${estiloEntrada} !mt-0`;

export function CamposFonte({ comNome = true, termo }: { comNome?: boolean; termo?: VigenciaDoTermo }) {
  const raiz = useRef<HTMLDivElement>(null);
  const proxima = useRef(2);
  const [forma, setForma] = useState<'global' | 'per_capita'>('global');
  const [valorGlobal, setValorGlobal] = useState('');
  const [perCapita, setPerCapita] = useState('');
  const [periodicidade, setPeriodicidade] = useState<'mensal' | 'anual'>('mensal');
  const [parcelas, setParcelas] = useState<LinhaParcela[]>([{ chave: 1, mes: '', valor: '' }]);
  const [categorias, setCategorias] = useState<LinhaCategoria[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  // No "Novo termo" a vigência e as vagas estão em outros passos do mesmo formulário: lidos na hora.
  const [lidos, setLidos] = useState<VigenciaDoTermo | undefined>(termo);

  useEffect(() => {
    if (termo) return;
    const form = raiz.current?.closest('form');
    if (!form) return;
    const ler = () => {
      const v = (n: string) => String((form.elements.namedItem(n) as HTMLInputElement | null)?.value ?? '');
      setLidos({ inicio: v('inicio'), fim: v('fim'), vagasCusteadas: Number(v('vagas_custeadas')) || 0 });
    };
    ler();
    form.addEventListener('input', ler);
    return () => form.removeEventListener('input', ler);
  }, [termo]);

  const vigencia = termo ?? lidos;
  const cobertura = vigencia?.inicio && vigencia?.fim && vigencia.fim > vigencia.inicio ? mesesEntre(vigencia.inicio.slice(0, 7), vigencia.fim.slice(0, 7)) : [];
  const valorDaFonte: number | null =
    forma === 'global'
      ? paraNumero(valorGlobal)
      : paraNumero(perCapita) && vigencia && cobertura.length && vigencia.vagasCusteadas > 0
        ? valorInicialDaFonte({ forma: 'per_capita', valorInicial: null, perCapita: paraNumero(perCapita), periodicidade }, vigencia.vagasCusteadas, cobertura.length)
        : null;

  const somaCronograma = parcelas.reduce((s, p) => s + Math.round((paraNumero(p.valor) ?? 0) * 100), 0) / 100;
  const somaParceria = categorias.reduce((s, c) => s + Math.round((paraNumero(c.valor) ?? 0) * 100), 0) / 100;
  const somaContra = categorias.reduce((s, c) => s + Math.round((paraNumero(c.contrapartida) ?? 0) * 100), 0) / 100;

  const novaParcela = (mes = '', valor = ''): LinhaParcela => ({ chave: proxima.current++, mes, valor });
  const novaCategoria = (): LinhaCategoria => ({ chave: proxima.current++, nome: '', valor: '', contrapartida: '' });
  const mudarParcela = (chave: number, campo: 'mes' | 'valor', v: string) => setParcelas((l) => l.map((p) => (p.chave === chave ? { ...p, [campo]: v } : p)));
  const mudarCategoria = (chave: number, campo: 'nome' | 'valor' | 'contrapartida', v: string) => setCategorias((l) => l.map((c) => (c.chave === chave ? { ...c, [campo]: v } : c)));

  function adicionarMes() {
    setAviso(null);
    const ultimo = [...parcelas].reverse().find((p) => p.mes)?.mes ?? '';
    setParcelas((l) => [...l, novaParcela(proximoMes(ultimo))]);
  }
  function preencherVigencia() {
    setAviso(null);
    if (cobertura.length === 0) return setAviso('Informe o início e o fim da vigência do termo para listar os meses.');
    setParcelas(cobertura.map((m) => novaParcela(m)));
  }
  function dividir() {
    const marcados = parcelas.filter((p) => p.mes).map((p) => p.mes);
    if (marcados.length === 0) return setAviso('Escolha ao menos um mês para dividir o valor.');
    if (!valorDaFonte || valorDaFonte <= 0) return setAviso('Informe o valor da fonte para dividir.');
    const partes = new Map(dividirEmPartesIguais(valorDaFonte, marcados).map((p) => [p.mes, p.valor]));
    setAviso(null);
    setParcelas((l) => l.map((p) => (p.mes && partes.has(p.mes) ? { ...p, valor: String(partes.get(p.mes)).replace('.', ',') } : p)));
  }

  const diferenca = valorDaFonte === null ? null : Math.round((valorDaFonte - somaCronograma) * 100) / 100;

  return (
    <div className="space-y-4" ref={raiz}>
      {comNome && (
        <Campo rotulo="Nome da fonte" obrigatorio dica="Ex.: Fundo municipal, cofinanciamento estadual.">
          <input name="fonte_nome" required className={estiloEntrada} />
        </Campo>
      )}
      <Campo rotulo="Como o valor é informado" obrigatorio>
        <select name="forma" value={forma} onChange={(e) => setForma(e.target.value as 'global' | 'per_capita')} className={estiloEntrada}>
          <option value="global">Valor global (digito o valor)</option>
          <option value="per_capita">Per capita (valor × vagas custeadas × meses)</option>
        </select>
      </Campo>
      <div className="grid gap-4 sm:grid-cols-3">
        <Campo rotulo="Valor inicial (global)" dica="Só na forma global.">
          <input name="valor_inicial" inputMode="decimal" value={valorGlobal} onChange={(e) => setValorGlobal(e.target.value)} className={estiloEntrada} />
        </Campo>
        <Campo rotulo="Per capita" dica="Só na forma per capita.">
          <input name="per_capita" inputMode="decimal" value={perCapita} onChange={(e) => setPerCapita(e.target.value)} className={estiloEntrada} />
        </Campo>
        <Campo rotulo="O per capita é">
          <select name="periodicidade" value={periodicidade} onChange={(e) => setPeriodicidade(e.target.value as 'mensal' | 'anual')} className={estiloEntrada}>
            <option value="mensal">Mensal</option>
            <option value="anual">Anual</option>
          </select>
        </Campo>
      </div>
      {forma === 'per_capita' && valorDaFonte !== null && (
        <p className="text-sm text-texto-suave">
          Valor da fonte pela conta: {dinheiro(valorDaFonte)} ({vigencia?.vagasCusteadas} vaga(s) custeada(s), {cobertura.length} mês(es) de vigência).
        </p>
      )}

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">
          Cronograma de desembolso<span className="ml-0.5 text-erro" aria-hidden="true">*</span>
        </legend>
        <p className="text-sm text-texto-suave">Os meses em que o dinheiro entra e o valor de cada um. A soma deve bater com o valor da fonte; se não bater, a ficha avisa.</p>
        {parcelas.length === 0 && <p className="text-sm text-texto-suave">Nenhum mês ainda. Adicione os meses em que o dinheiro entra.</p>}
        <ul className="space-y-2">
          {parcelas.map((p, i) => (
            <li key={p.chave} className="grid grid-cols-1 gap-2 rounded-md border border-borda p-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:border-0 sm:p-0">
              <label className="block text-sm">
                <span className="font-semibold">Mês</span>
                <input
                  type="month"
                  name="parcela_mes"
                  value={p.mes}
                  onChange={(e) => mudarParcela(p.chave, 'mes', e.target.value)}
                  className={estiloCelula}
                />
              </label>
              <label className="block text-sm">
                <span className="font-semibold">Valor</span>
                <input
                  name="parcela_valor"
                  inputMode="decimal"
                  value={p.valor}
                  onChange={(e) => mudarParcela(p.chave, 'valor', e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && i === parcelas.length - 1) {
                      e.preventDefault();
                      adicionarMes();
                    }
                  }}
                  className={estiloCelula}
                />
              </label>
              <Botao
                type="button"
                variante="secundario"
                className="min-h-11"
                aria-label={p.mes ? `Remover parcela de ${nomeMes(p.mes)}` : `Remover parcela ${i + 1}`}
                onClick={() => setParcelas((l) => l.filter((x) => x.chave !== p.chave))}
              >
                Remover
              </Botao>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Botao type="button" variante="secundario" className={pequeno} onClick={adicionarMes}>Adicionar mês</Botao>
          <Botao type="button" variante="secundario" className={pequeno} onClick={preencherVigencia}>Preencher meses da vigência</Botao>
          <Botao type="button" variante="secundario" className={pequeno} onClick={dividir}>Dividir em partes iguais</Botao>
        </div>
        {aviso && <Aviso tipo="atencao">{aviso}</Aviso>}
        <p className="text-sm tabular-nums" aria-live="polite">
          Soma: {dinheiro(somaCronograma)}
          {valorDaFonte !== null ? ` · valor da fonte: ${dinheiro(valorDaFonte)} · diferença: ${dinheiro(diferenca ?? 0)}` : ' · informe o valor da fonte para conferir'}
          {diferenca !== null && diferenca !== 0 && <strong className="ml-1 text-aviso">(a soma não bate com o valor da fonte; isso é só um aviso)</strong>}
        </p>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">Plano de aplicação (opcional)</legend>
        <p className="text-sm text-texto-suave">
          Deixe em branco o que não se aplica. A contrapartida da fonte é a soma da coluna Valor de contrapartida.
        </p>
        <datalist id="categorias-sugeridas">
          {CATEGORIAS_SUGERIDAS.map((c) => <option key={c} value={c} />)}
        </datalist>
        {categorias.length === 0 && <p className="text-sm text-texto-suave">Sem plano de aplicação. Você pode cadastrar depois.</p>}
        <ul className="space-y-2">
          {categorias.map((c, i) => (
            <li key={c.chave} className="grid grid-cols-1 gap-2 rounded-md border border-borda p-2 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end sm:border-0 sm:p-0">
              <label className="block text-sm">
                <span className="font-semibold">Categoria</span>
                <input name="cat_nome" list="categorias-sugeridas" value={c.nome} onChange={(e) => mudarCategoria(c.chave, 'nome', e.target.value)} className={estiloCelula} />
              </label>
              <label className="block text-sm">
                <span className="font-semibold">Valor da parceria</span>
                <input name="cat_valor" inputMode="decimal" value={c.valor} onChange={(e) => mudarCategoria(c.chave, 'valor', e.target.value)} className={estiloCelula} />
              </label>
              <label className="block text-sm">
                <span className="font-semibold">Valor de contrapartida</span>
                <input name="cat_contrapartida" inputMode="decimal" value={c.contrapartida} onChange={(e) => mudarCategoria(c.chave, 'contrapartida', e.target.value)} className={estiloCelula} />
              </label>
              <Botao
                type="button"
                variante="secundario"
                className="min-h-11"
                aria-label={c.nome ? `Remover categoria ${c.nome}` : `Remover categoria ${i + 1}`}
                onClick={() => setCategorias((l) => l.filter((x) => x.chave !== c.chave))}
              >
                Remover
              </Botao>
            </li>
          ))}
        </ul>
        <Botao type="button" variante="secundario" className={pequeno} onClick={() => setCategorias((l) => [...l, novaCategoria()])}>Adicionar categoria</Botao>
        {categorias.length > 0 && (
          <p className="text-sm tabular-nums" aria-live="polite">
            Total · Valor da parceria: {dinheiro(somaParceria)}
            {valorDaFonte !== null ? ` de ${dinheiro(valorDaFonte)} da fonte` : ''} · Contrapartida: {dinheiro(somaContra)}
          </p>
        )}
      </fieldset>

      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="permite_remanejar" value="sim" className="mt-0.5" />
        <span className="font-semibold">Permite remanejar entre categorias</span>
      </label>
    </div>
  );
}
