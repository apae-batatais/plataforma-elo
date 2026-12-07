'use client';

import { useRef, useState } from 'react';
import { Botao } from '@/ui/botao';
import { Aviso } from '@/ui/aviso';
import { estiloEntrada } from '@/ui/campo';

interface Rascunho {
  resumo: string;
  telefone: string;
  cidade: string;
  formacoes: { curso: string; instituicao_ensino: string; nivel: string; situacao: string; inicio: string | null; fim: string | null }[];
  experiencias: { empresa: string; cargo: string; atividades: string; inicio: string | null; fim: string | null }[];
}
export type RespostaDoAssistente = { ok: true; rascunho: Rascunho; restantes: number } | { ok: false; aviso: string; restantes?: number };

type Reconhecimento = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null; start(): void; stop(): void };
const vozDoNavegador = (): (new () => Reconhecimento) | null => {
  const w = window as unknown as { SpeechRecognition?: new () => Reconhecimento; webkitSpeechRecognition?: new () => Reconhecimento };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

const campo = (nome: string) => document.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`[name="${nome}"]`);

/** Preenche só o que está vazio: o que a pessoa já escreveu nunca é trocado. */
function preencherEscalar(nome: string, valor: string | null | undefined) {
  const c = campo(nome);
  if (!c || !valor || c.value.trim()) return false;
  c.value = valor;
  c.classList.add('ring-2', 'ring-destaque');
  return true;
}

/** A linha em branco do fim da lista; se já foi usada, clona uma nova (o formulário descarta as linhas em branco ao salvar). */
function linhaLivre(nomeChave: string, nomeBase: string): HTMLFieldSetElement | null {
  const chaves = [...document.querySelectorAll<HTMLInputElement>(`[name="${nomeChave}"]`)];
  const livre = chaves.find((k) => !k.value && !(k.closest('fieldset')?.querySelector<HTMLInputElement>(`[name="${nomeBase}"]`)?.value ?? '').trim());
  if (livre) return livre.closest('fieldset');
  const ultima = chaves.at(-1)?.closest('fieldset');
  if (!ultima) return null;
  const nova = ultima.cloneNode(true) as HTMLFieldSetElement;
  nova.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input:not([type=checkbox]), textarea').forEach((x) => (x.value = ''));
  nova.querySelectorAll('input[type=checkbox]').forEach((x) => x.closest('label')?.remove());
  ultima.after(nova);
  return nova;
}

function aplicar(r: Rascunho): number {
  let n = 0;
  if (preencherEscalar('resumo', r.resumo)) n++;
  if (preencherEscalar('telefone', r.telefone)) n++;
  if (preencherEscalar('cidade', r.cidade)) n++;
  const por = (f: HTMLFieldSetElement, nome: string, v: string | null) => {
    const c = f.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`[name="${nome}"]`);
    if (c && v) {
      c.value = v;
      c.classList.add('ring-2', 'ring-destaque');
    }
  };
  for (const f of r.formacoes) {
    const e = linhaLivre('f_id', 'f_curso');
    if (!e) break;
    por(e, 'f_curso', f.curso); por(e, 'f_escola', f.instituicao_ensino); por(e, 'f_nivel', f.nivel); por(e, 'f_situacao', f.situacao); por(e, 'f_inicio', f.inicio); por(e, 'f_fim', f.fim);
    n++;
  }
  for (const x of r.experiencias) {
    const e = linhaLivre('x_id', 'x_empresa');
    if (!e) break;
    por(e, 'x_empresa', x.empresa); por(e, 'x_cargo', x.cargo); por(e, 'x_atividades', x.atividades); por(e, 'x_inicio', x.inicio); por(e, 'x_fim', x.fim);
    n++;
  }
  return n;
}

/**
 * Ajuda a preencher o currículo: o candidato fala, digita ou envia um arquivo pronto; o agente organiza nos campos
 * do formulário abaixo. Nada é salvo aqui: o candidato revisa e clica em "Salvar currículo".
 */
export function AssistenteDoCurriculo({ organizar, restantesInicial }: { organizar: (f: FormData) => Promise<RespostaDoAssistente>; restantesInicial: number }) {
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [ouvindo, setOuvindo] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'info' | 'erro'; texto: string } | null>(null);
  const [restantes, setRestantes] = useState(restantesInicial);
  const arquivo = useRef<HTMLInputElement>(null);
  const voz = useRef<Reconhecimento | null>(null);
  const temVoz = typeof window !== 'undefined' && !!vozDoNavegador();

  function falar() {
    if (ouvindo) return voz.current?.stop();
    const Classe = vozDoNavegador();
    if (!Classe) return;
    const r = new Classe();
    r.lang = 'pt-BR';
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      let t = '';
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) t += e.results[i][0].transcript + ' ';
      if (t) setTexto((antes) => `${antes}${antes && !antes.endsWith(' ') ? ' ' : ''}${t.trim()}`);
    };
    r.onend = () => setOuvindo(false);
    r.onerror = () => {
      setOuvindo(false);
      setAviso({ tipo: 'info', texto: 'Não conseguimos usar o microfone. Digite o texto ou preencha à mão.' });
    };
    voz.current = r;
    setOuvindo(true);
    r.start();
  }

  async function enviar() {
    const f = new FormData();
    const a = arquivo.current?.files?.[0];
    if (a) f.set('arquivo', a);
    else f.set('texto', texto);
    setOcupado(true);
    setAviso(null);
    try {
      const r = await organizar(f);
      if (r.restantes !== undefined) setRestantes(r.restantes);
      if (!r.ok) return setAviso({ tipo: 'info', texto: r.aviso });
      const n = aplicar(r.rascunho);
      setAviso({ tipo: n ? 'sucesso' : 'info', texto: n ? 'Pronto. Os campos preenchidos estão com contorno: confira, corrija o que precisar e clique em "Salvar currículo". Nada foi salvo ainda.' : 'O agente não encontrou nada novo para preencher. Pode preencher à mão.' });
      setTexto('');
      if (arquivo.current) arquivo.current.value = '';
    } catch {
      setAviso({ tipo: 'info', texto: 'Não conseguimos preencher automaticamente agora. Pode preencher à mão.' });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="space-y-3 rounded-lg border border-borda bg-superficie p-4" aria-labelledby="agente">
      <h2 id="agente" className="text-lg font-semibold">Preencher com ajuda</h2>
      <p className="text-sm text-texto-suave">
        Conte sobre você (estudos, trabalhos, cidade, telefone) por voz ou por texto, ou envie um currículo pronto. O agente organiza nos campos abaixo e você confere antes de salvar.
        O que você enviar aqui é lido por um serviço de inteligência artificial só para organizar o texto; não coloque CPF nem endereço.
      </p>
      <label className="block text-sm">
        <span className="font-semibold">Conte aqui</span>
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={4} maxLength={12000} className={estiloEntrada} placeholder="Ex.: Trabalhei 3 anos como auxiliar administrativo e fiz curso técnico em informática." />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        {temVoz && (
          <Botao type="button" variante="secundario" onClick={falar} aria-pressed={ouvindo}>
            {ouvindo ? 'Parar de ouvir' : 'Falar'}
          </Botao>
        )}
        <Botao type="button" onClick={enviar} disabled={ocupado || restantes <= 0}>
          {ocupado ? 'Organizando…' : 'Organizar nos campos'}
        </Botao>
      </div>
      <label className="block text-sm">
        <span className="font-semibold">Já tenho um currículo pronto</span>
        <span className="block text-texto-suave">PDF ou Word (.docx), até 5 MB. Se enviar um arquivo, ele é usado no lugar do texto acima.</span>
        <input ref={arquivo} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="mt-1.5 block w-full text-sm" />
      </label>
      <p className="text-sm text-texto-suave" aria-live="polite">{restantes > 0 ? `Você ainda pode usar o agente ${restantes} ${restantes === 1 ? 'vez' : 'vezes'} hoje.` : 'Você já usou o agente o máximo de vezes hoje. Preencha à mão ou volte amanhã.'}</p>
      <div aria-live="polite">{aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}</div>
    </section>
  );
}
