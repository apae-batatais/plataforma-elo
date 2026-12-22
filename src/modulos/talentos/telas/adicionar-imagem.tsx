'use client';

/**
 * Adicionar imagem ao carrossel (Apps › Talentos › Divulgação do Talentos).
 * O arquivo vai direto para o armazenamento da instituição; depois a imagem é registrada com o texto
 * alternativo. Um erro nunca apaga o que foi digitado.
 */
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Aviso } from '@/ui/aviso';
import { Botao } from '@/ui/botao';
import { Campo, estiloEntrada } from '@/ui/campo';
import { LIMITES_DIVULGACAO, MIME_DA_IMAGEM, tipoDaImagem } from '../dominio/divulgacao';

type Iniciar = (a: { mime: string; tamanho: number }) => Promise<{ url?: string; erro?: string }>;
type Registrar = (a: { arquivoId: string; nomeOriginal: string; textoAlternativo: string }) => Promise<{ erro?: string }>;

function enviarArquivo(url: string, corpo: Blob, mime: string, progresso: (p: number) => void): Promise<string> {
  return new Promise((ok, falha) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', mime);
    xhr.upload.onprogress = (e) => e.lengthComputable && progresso(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      try {
        const r = JSON.parse(xhr.responseText) as { id?: string; erro?: string };
        if (xhr.status >= 200 && xhr.status < 300 && r.id) ok(r.id);
        else falha(new Error(r.erro ?? `O envio falhou (${xhr.status}). Tente de novo.`));
      } catch {
        falha(new Error(`O envio falhou (${xhr.status}). Tente de novo.`));
      }
    };
    xhr.onerror = () => falha(new Error('A internet caiu durante o envio. Tente de novo.'));
    xhr.send(corpo);
  });
}

export function AdicionarImagem({ iniciar, registrar, cheio }: { iniciar: Iniciar; registrar: Registrar; cheio: boolean }) {
  const router = useRouter();
  const campoArquivo = useRef<HTMLInputElement>(null);
  const [alt, setAlt] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [progresso, setProgresso] = useState<number | null>(null);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);
    const arquivo = campoArquivo.current?.files?.[0];
    if (!arquivo) return setErro('Escolha a imagem.');
    if (!tipoDaImagem(arquivo.type)) return setErro('Envie uma imagem JPEG, PNG ou WebP.');
    if (arquivo.size > LIMITES_DIVULGACAO.imagemBytes) return setErro('A imagem passa de 2 MB. Reduza o tamanho e envie de novo.');
    if (!alt.trim()) return setErro('Descreva a imagem no texto alternativo (para quem não consegue vê-la).');
    setProgresso(0);
    try {
      const r = await iniciar({ mime: arquivo.type, tamanho: arquivo.size });
      if (!r.url) throw new Error(r.erro ?? 'Não foi possível enviar.');
      const arquivoId = await enviarArquivo(r.url, arquivo, arquivo.type, setProgresso);
      const g = await registrar({ arquivoId, nomeOriginal: arquivo.name, textoAlternativo: alt });
      if (g.erro) throw new Error(g.erro);
      setAlt('');
      if (campoArquivo.current) campoArquivo.current.value = '';
      router.refresh();
    } catch (x) {
      setErro((x as Error).message);
    } finally {
      setProgresso(null);
    }
  }

  if (cheio) return <Aviso tipo="info">O carrossel já tem {LIMITES_DIVULGACAO.imagens} imagens. Retire uma para adicionar outra.</Aviso>;

  return (
    <form onSubmit={enviar} className="space-y-3 rounded-lg border border-borda p-4">
      <Aviso tipo="atencao" titulo="Imagens do carrossel são públicas">
        Qualquer pessoa na internet pode vê-las. Use só imagens que a instituição pode divulgar, e pessoas só com autorização de uso de imagem.
      </Aviso>
      <Campo rotulo="Imagem" obrigatorio dica={`JPEG, PNG ou WebP, até 2 MB.`}>
        <input ref={campoArquivo} type="file" accept={Object.values(MIME_DA_IMAGEM).join(',')} className={estiloEntrada} />
      </Campo>
      <Campo rotulo="Texto alternativo" obrigatorio dica="Descreva a imagem em uma frase, para quem usa leitor de tela. Até 200 caracteres.">
        <input value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={LIMITES_DIVULGACAO.textoAlternativo} className={`${estiloEntrada} w-full max-w-xl`} />
      </Campo>
      {erro && <Aviso tipo="erro" titulo="A imagem não foi adicionada">{erro}</Aviso>}
      <Botao type="submit" disabled={progresso !== null}>
        {progresso === null ? 'Adicionar imagem' : `Enviando… ${progresso}%`}
      </Botao>
    </form>
  );
}
