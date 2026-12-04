import { Moldura } from '@/modulos/talentos/telas/moldura';
import { aplicacaoDoTalentos } from '@/plataforma/talentos';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { Indisponivel } from '../indisponivel';
import { acaoConfirmar } from '../acoes';

export const metadata = { title: 'Confirmar e-mail' };

/** Confirmar é um botão (não um link que age sozinho): programa de leitura de e-mail não confirma por engano. */
export default async function Confirmar({ searchParams }: { searchParams: Promise<{ codigo?: string }> }) {
  const app = await aplicacaoDoTalentos();
  if (!app) return <Indisponivel />;
  const { codigo } = await searchParams;
  return (
    <Moldura instituicao={app.instituicao.nome} titulo="Confirmar e-mail" descricao={codigo ? 'Falta só um clique para ativar a sua conta.' : 'Este link está incompleto. Abra de novo o link que enviamos por e-mail.'}>
      {codigo && (
        <form action={acaoConfirmar}>
          <input type="hidden" name="codigo" value={codigo} />
          <BotaoEnviar enviando="Confirmando…">Confirmar meu e-mail</BotaoEnviar>
        </form>
      )}
    </Moldura>
  );
}
