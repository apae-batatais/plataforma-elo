import { Mensagens, Moldura } from '@/modulos/talentos/telas/moldura';
import { aplicacaoDoTalentos } from '@/plataforma/talentos';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { Campo, estiloEntrada } from '@/ui/campo';
import { Indisponivel } from '../indisponivel';
import { acaoRedefinir } from '../acoes';

export const metadata = { title: 'Nova senha' };

export default async function Redefinir({ searchParams }: { searchParams: Promise<{ codigo?: string; erro?: string }> }) {
  const app = await aplicacaoDoTalentos();
  if (!app) return <Indisponivel />;
  const { codigo, erro } = await searchParams;
  return (
    <Moldura instituicao={app.instituicao.nome} titulo="Criar nova senha" descricao={codigo ? undefined : 'Este link está incompleto. Peça um novo em "Esqueci minha senha".'}>
      <Mensagens erro={erro} />
      {codigo && (
        <form action={acaoRedefinir} className="space-y-4">
          <input type="hidden" name="codigo" value={codigo} />
          <Campo rotulo="Nova senha" obrigatorio dica="Pelo menos 8 caracteres.">
            <input name="senha" type="password" required minLength={8} maxLength={128} autoComplete="new-password" className={estiloEntrada} />
          </Campo>
          <BotaoEnviar enviando="Salvando…">Salvar nova senha</BotaoEnviar>
        </form>
      )}
    </Moldura>
  );
}
