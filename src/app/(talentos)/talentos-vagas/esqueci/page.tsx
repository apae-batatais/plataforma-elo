import Link from 'next/link';
import { Mensagens, Moldura, link } from '@/modulos/talentos/telas/moldura';
import { aplicacaoDoTalentos, rotasDoTalentos } from '@/plataforma/talentos';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { Campo, estiloEntrada } from '@/ui/campo';
import { Indisponivel } from '../indisponivel';
import { acaoEsqueci } from '../acoes';

export const metadata = { title: 'Esqueci minha senha' };

export default async function Esqueci({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const rt = await rotasDoTalentos();
  const app = await aplicacaoDoTalentos();
  if (!app) return <Indisponivel />;
  const { erro, ok } = await searchParams;
  return (
    <Moldura instituicao={app.instituicao.nome} titulo="Esqueci minha senha" descricao="Informe o e-mail da conta e enviaremos um link para criar uma nova senha.">
      <Mensagens erro={erro} ok={ok} />
      <form action={acaoEsqueci} className="space-y-4">
        <Campo rotulo="E-mail" obrigatorio>
          <input name="email" type="email" required autoComplete="email" className={estiloEntrada} />
        </Campo>
        <BotaoEnviar enviando="Enviando…">Enviar link</BotaoEnviar>
      </form>
      <p className="text-sm">
        <Link href={rt('/talentos-vagas/entrar')} className={link}>Voltar para Entrar</Link>
      </p>
    </Moldura>
  );
}
