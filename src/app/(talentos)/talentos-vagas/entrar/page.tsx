import Link from 'next/link';
import { EMAIL_DEMONSTRACAO, SENHA_DA_DEMONSTRACAO } from '@/modulos/talentos';
import { Mensagens, Moldura, link } from '@/modulos/talentos/telas/moldura';
import { aplicacaoDoTalentos, candidatoLogado, rotasDoTalentos } from '@/plataforma/talentos';
import { redirect } from 'next/navigation';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { Campo, estiloEntrada } from '@/ui/campo';
import { Aviso } from '@/ui/aviso';
import { Indisponivel } from '../indisponivel';
import { acaoEntrar, acaoReenviar } from '../acoes';

export const metadata = { title: 'Entrar' };

export default async function Entrar({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string; reenviar?: string }> }) {
  const rt = await rotasDoTalentos();
  const app = await aplicacaoDoTalentos();
  if (!app) return <Indisponivel />;
  if (await candidatoLogado()) redirect(rt('/talentos-vagas/curriculo'));
  const { erro, ok, reenviar } = await searchParams;
  return (
    <Moldura instituicao={app.instituicao.nome} titulo="Entrar" descricao="Acesse o seu currículo e as suas candidaturas.">
      <Mensagens erro={erro} ok={ok} />
      {app.config.modo === 'demonstracao' && (
        <Aviso tipo="info" titulo="Demonstração">
          Entre com {EMAIL_DEMONSTRACAO} e a senha {SENHA_DA_DEMONSTRACAO}.
        </Aviso>
      )}
      <form action={acaoEntrar} className="space-y-4">
        <Campo rotulo="E-mail" obrigatorio>
          <input name="email" type="email" required autoComplete="username" className={estiloEntrada} />
        </Campo>
        <Campo rotulo="Senha" obrigatorio>
          <input name="senha" type="password" required autoComplete="current-password" className={estiloEntrada} />
        </Campo>
        <BotaoEnviar enviando="Entrando…">Entrar</BotaoEnviar>
      </form>
      <p className="text-sm">
        <Link href={rt('/talentos-vagas/esqueci')} className={link}>Esqueci minha senha</Link> · <Link href={rt('/talentos-vagas/cadastro')} className={link}>Criar conta</Link>
      </p>
      {reenviar && (
        <form action={acaoReenviar} className="space-y-3 rounded-lg border border-borda bg-superficie p-4">
          <p className="text-sm font-semibold">Não recebeu o e-mail de confirmação?</p>
          <Campo rotulo="E-mail da conta" obrigatorio>
            <input name="email" type="email" required className={estiloEntrada} />
          </Campo>
          <BotaoEnviar variante="secundario" enviando="Enviando…">Reenviar confirmação</BotaoEnviar>
        </form>
      )}
    </Moldura>
  );
}
