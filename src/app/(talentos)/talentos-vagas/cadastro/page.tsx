import Link from 'next/link';
import { mensagensDaDemonstracao } from '@/plataforma/email';
import { Mensagens, Moldura, link } from '@/modulos/talentos/telas/moldura';
import { aplicacaoDoTalentos, rotasDoTalentos } from '@/plataforma/talentos';
import { Aviso } from '@/ui/aviso';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { Campo, estiloEntrada } from '@/ui/campo';
import { Indisponivel } from '../indisponivel';
import { acaoCadastrar } from '../acoes';

export const metadata = { title: 'Criar conta' };

export default async function Cadastro({ searchParams }: { searchParams: Promise<{ erro?: string; enviado?: string; ja?: string }> }) {
  const rt = await rotasDoTalentos();
  const app = await aplicacaoDoTalentos();
  if (!app) return <Indisponivel />;
  const { erro, enviado, ja } = await searchParams;
  if (enviado) {
    // Na demonstração nenhum e-mail sai de verdade: o link aparece aqui para a conferência.
    const ultima = app.config.modo === 'demonstracao' ? mensagensDaDemonstracao(app.instituicao).at(-1) : undefined;
    const linkDemo = ultima ? /https?:\/\/\S+\/talentos\/confirmar\?codigo=\S+/.exec(ultima.texto)?.[0] : undefined;
    return (
      <Moldura instituicao={app.instituicao.nome} titulo="Quase lá: confirme seu e-mail" descricao="Enviamos um link para o e-mail que você informou. Abra-o para ativar a conta. Ele vale por 48 horas.">
        {linkDemo && (
          <Aviso tipo="info" titulo="Demonstração">
            Nenhum e-mail sai de verdade. <a className={link} href={linkDemo.replace(/^https?:\/\/[^/]+/, '')}>Abrir o link de confirmação</a>.
          </Aviso>
        )}
        <p className="text-sm">
          <Link href={rt('/talentos-vagas/entrar')} className={link}>Ir para Entrar</Link>
        </p>
      </Moldura>
    );
  }
  return (
    <Moldura instituicao={app.instituicao.nome} titulo="Criar conta" descricao="Cadastre-se para guardar o seu currículo no banco de talentos da instituição.">
      <Mensagens erro={erro} />
      {ja && (
        <p className="text-sm">
          <Link href={rt('/talentos-vagas/entrar')} className={link}>Entrar</Link> · <Link href={rt('/talentos-vagas/esqueci')} className={link}>Esqueci minha senha</Link>
        </p>
      )}
      <form action={acaoCadastrar} className="space-y-4">
        <Campo rotulo="Nome" obrigatorio>
          <input name="nome" required maxLength={120} autoComplete="name" className={estiloEntrada} />
        </Campo>
        <Campo rotulo="E-mail" obrigatorio dica="Enviaremos um link de confirmação para ele.">
          <input name="email" type="email" required autoComplete="email" className={estiloEntrada} />
        </Campo>
        <Campo rotulo="Senha" obrigatorio dica="Pelo menos 8 caracteres.">
          <input name="senha" type="password" required minLength={8} maxLength={128} autoComplete="new-password" className={estiloEntrada} />
        </Campo>
        {/* Armadilha para robôs: pessoas não veem nem preenchem. */}
        <div aria-hidden="true" className="absolute -left-[9999px]">
          <label>
            Não preencha<input name="site" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        <p className="text-sm text-texto-suave">Seus dados ficam só com esta instituição, que os usa para processos seletivos. Eles são anonimizados após 24 meses sem uso da conta.</p>
        <BotaoEnviar enviando="Criando…">Criar conta</BotaoEnviar>
      </form>
      <p className="text-sm">
        Já tem conta? <Link href={rt('/talentos-vagas/entrar')} className={link}>Entrar</Link>
      </p>
    </Moldura>
  );
}
