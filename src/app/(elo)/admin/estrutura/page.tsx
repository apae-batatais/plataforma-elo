import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { situacaoDaEstrutura } from '@/plataforma/estrutura';
import { configGeral } from '@/plataforma/instituicao';
import { usuarioLogado } from '@/plataforma/sessao';
import { Aviso } from '@/ui/aviso';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { CabecalhoPagina, Secao } from '@/ui/pagina';
import { prepararEstruturaAgora } from './acoes';

export const metadata: Metadata = { title: 'Atualização do Elo' };

export default async function Estrutura({ searchParams }: { searchParams: Promise<{ resultado?: string }> }) {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  if (!usuario.autorizador.temPermissao('core.organizacao.gerenciar')) redirect('/');
  const app = await obterAplicacao();
  const { resultado } = await searchParams;
  const comRede = !!configGeral().rede;
  const falhou = resultado?.startsWith('Não foi possível');
  const est = usuario.estruturaPendente ? null : await situacaoDaEstrutura();
  // Pasta de anexos (ADR-014): confere se existe e se a conta de serviço pode gravar.
  const pasta = app.arquivos ? await app.arquivos.conferirPasta().catch((e: Error) => ({ ok: false as const, motivo: e.message })) : null;

  return (
    <div className="max-w-3xl space-y-6">
      <CabecalhoPagina
        trilha={[{ rotulo: 'Início', href: '/' }, { rotulo: 'Administração' }, { rotulo: 'Atualização do Elo' }]}
        titulo="Atualização do Elo"
        descricao="Grava no banco da instituição os perfis, as permissões e a configuração inicial que a versão do Elo trouxe. Pode ser usado quantas vezes for preciso: nada que já existe é apagado."
      />

      {usuario.estruturaPendente && (
        <Aviso tipo="atencao" titulo="Primeiro uso: o banco ainda não tem a configuração inicial">
          Clique em <strong>Aplicar atualização</strong>. Depois disso, o restante da plataforma fica disponível.
        </Aviso>
      )}
      {!usuario.estruturaPendente && est?.desatualizada && !resultado && (
        <Aviso tipo="atencao" titulo="Há uma atualização esperando por aqui">
          A versão publicada trouxe {est.perfisFaltando.length > 0 && <>perfis novos ({est.perfisFaltando.join(', ')}) e </>}
          {est.permissoesFaltando} {est.permissoesFaltando === 1 ? 'permissão nova' : 'permissões novas'}. Elas só passam a valer depois de{' '}
          <strong>Aplicar atualização</strong>; até lá, alguns itens do menu podem não aparecer para a equipe. Depois, quem estiver usando o Elo deve sair e
          entrar de novo.
        </Aviso>
      )}
      {resultado && (
        <Aviso
          tipo={falhou ? 'erro' : resultado.includes('Atenção') ? 'atencao' : 'sucesso'}
          titulo={falhou ? 'A atualização não foi aplicada' : 'Atualização conferida'}
        >
          {resultado}
        </Aviso>
      )}

      {comRede ? (
        <Secao titulo="Quem aplica a atualização" descricao="A Administração da rede cuida do banco da instituição e da pasta de anexos.">
          <p className="text-sm">
            A atualização é aplicada pela <strong>Administração da rede</strong>, depois de cada versão nova do Elo. Se aparecer um aviso de
            atualização esperando, peça a ela para usar <strong>Aplicar atualização</strong> para esta instituição.
          </p>
        </Secao>
      ) : (
        <Secao titulo="Aplicar atualização" descricao="Leva alguns segundos. Você pode continuar usando a plataforma normalmente depois.">
          <form action={prepararEstruturaAgora}>
            <BotaoEnviar enviando="Aplicando a atualização…">Aplicar atualização</BotaoEnviar>
          </form>
        </Secao>
      )}

      <Secao
        titulo="Fotos e vídeos das requisições"
        descricao="Ficam numa pasta de uma unidade compartilhada do Drive da instituição, informada no cadastro da rede."
      >
        {!pasta ? (
          <p className="text-sm">
            Ainda não há pasta de anexos: as requisições não aceitam foto nem vídeo. Para ativar, crie uma unidade compartilhada no Drive da instituição,
            adicione a conta de serviço do Elo como <strong>Gerente de conteúdo</strong> e peça à Administração da rede para informar o ID da pasta no cadastro.
          </p>
        ) : pasta.ok ? (
          <Aviso tipo="sucesso" titulo="Pasta de anexos funcionando">
            {pasta.nome}
          </Aviso>
        ) : (
          <Aviso tipo="erro" titulo="A pasta de anexos não está acessível">
            {pasta.motivo}
          </Aviso>
        )}
      </Secao>
    </div>
  );
}
