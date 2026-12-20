import type { Metadata } from 'next';
import { configGeral, instituicaoAtual } from '@/plataforma/instituicao';
import { instituicoesDoElo } from '@/plataforma/rede';
import { MarcaElo, NOME_PLATAFORMA, textoVersao } from '@/ui/marca';
import { redirect } from 'next/navigation';
import { lerTabelas } from '@/nucleo/dados/tabela';
import { USUARIOS_FICTICIOS } from '@/nucleo/estrutura/dados-ficticios';
import { Areas, Atribuicoes, Perfis, Servicos, Usuarios } from '@/nucleo/estrutura/tabelas';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { usuarioLogado } from '@/plataforma/sessao';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { entrarNaDemonstracao, escolherInstituicaoDemonstracao } from '../acoes-sessao';
import { BotaoGoogle } from './botao-google';

export const metadata: Metadata = { title: 'Entrar' };

/** Na entrada única (produção) ainda não se sabe a instituição: o texto é genérico, sem nome próprio. */
async function Moldura({ children, comInstituicao = true }: { children: React.ReactNode; comInstituicao?: boolean }) {
  const instituicao = comInstituicao ? await instituicaoAtual() : { nome: 'Plataforma para organizações da sociedade civil', nomeCompleto: 'Organizações da sociedade civil' };
  return (
    <div className="grid min-h-[calc(100vh-2.5rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <section className="flex flex-col justify-between bg-lateral px-8 py-10 text-lateral-texto lg:px-12 lg:py-14">
        <MarcaElo instituicao={instituicao.nome} grande />
        <div className="mt-10 max-w-md lg:mt-0">
          <p className="text-[1.75rem] font-bold leading-tight text-white lg:text-[2.1rem]">{comInstituicao ? `O elo entre os setores da ${instituicao.nome}.` : 'O elo entre os setores da sua instituição.'}</p>
          <p className="mt-3 text-lateral-suave">
            Os apps da sua instituição em um só lugar: orçamento, requisições, comunicação, avaliação e mais. Cada pessoa vê só o que o seu perfil permite.
          </p>
        </div>
        <div className="mt-10 hidden space-y-1 text-sm text-lateral-suave lg:block">
          <p>{instituicao.nomeCompleto}</p>
          <p className="text-xs">
            {NOME_PLATAFORMA} · {textoVersao()}
          </p>
        </div>
      </section>
      <section className="flex items-start justify-center px-5 py-10 lg:items-center lg:px-12">{children}</section>
    </div>
  );
}

const O_QUE_VE: Record<string, string> = {
  diretoria: 'Vê pessoas, auditoria e a folha completa.',
  administrador_plataforma: 'Configura acessos, serviços e planilhas.',
  financeiro: 'Opera a folha, a lotação e os parâmetros.',
  departamento_pessoal: 'Cadastra funcionários, salários e lotação.',
  coordenacao_servico: 'Vê atendidos e totais do seu escopo.',
  tecnico_avaliador: 'Vê atendidos do seu serviço.',
  leitura: 'Vê só totais e painéis.',
  compras: 'Cota as propostas de despesa das coordenações.',
  funcionario: 'Faz requisições e acompanha as suas.',
  almoxarifado: 'Atende as requisições de materiais.',
  informatica: 'Atende os chamados de TI.',
  patrimonio: 'Atende os pedidos de mobiliário.',
  manutencao: 'Atende os pedidos de manutenção.',
  cozinha: 'Atende as requisições da cozinha.',
  espacos: 'Decide as reservas de espaço.',
  transporte: 'Decide os pedidos de veículo.',
};

export default async function Entrar() {
  if (await usuarioLogado()) redirect('/');
  const geral = configGeral();

  if (geral.modo === 'producao') {
    return (
      <Moldura comInstituicao={false}>
        <div className="w-full max-w-sm space-y-6">
          <div>
            <h1 className="text-2xl font-bold">Entrar</h1>
            <p className="mt-1.5 text-texto-suave">Use a conta de e-mail que a sua instituição cadastrou no Elo.</p>
          </div>
          <BotaoGoogle clientId={geral.googleClientId} />
          <p className="text-sm text-texto-suave">Sem acesso? Peça à administração da sua instituição para cadastrar o seu e-mail e o seu perfil.</p>
        </div>
      </Moldura>
    );
  }

  const app = await obterAplicacao();
  const instituicoes = (await instituicoesDoElo(configGeral())).filter((i) => i.situacao === 'ativa');
  const [usuarios, atribuicoes, perfis, servicos, areas] = await lerTabelas(app.planilhas, [Usuarios, Atribuicoes, Perfis, Servicos, Areas] as const);
  const nomePerfil = new Map(perfis.todos().map((p) => [p.codigo, p.nome]));
  const nomeEscopo = new Map([...servicos.todos(), ...areas.todos()].map((s) => [s.codigo, s.nome]));
  const nomeUsuario = new Map<string, string>(USUARIOS_FICTICIOS.map((u) => [u.email, u.nome]));

  return (
    <Moldura>
      <div className="w-full max-w-xl">
        <h1 className="text-2xl font-bold">Entrar na demonstração</h1>
        <p className="mt-1.5 text-texto-suave">Escolha a instituição e um perfil fictício para ver a plataforma do jeito que ele vê.</p>
        {instituicoes.length > 1 && (
          <form action={escolherInstituicaoDemonstracao} className="mt-5">
            <fieldset>
              <legend className="text-sm font-semibold">Instituição</legend>
              <p className="text-xs text-texto-suave">Cada uma tem os próprios dados: o que muda numa não aparece na outra.</p>
              <div className="mt-2 inline-flex rounded-lg border border-borda bg-superficie-2 p-0.5 text-sm">
                {instituicoes.map((i) => (
                  <button
                    key={i.codigo}
                    name="instituicao"
                    value={i.codigo}
                    aria-pressed={i.codigo === app.instituicao.codigo}
                    className={`rounded-md px-3 py-1 font-semibold ${i.codigo === app.instituicao.codigo ? 'bg-superficie text-texto shadow-[0_1px_2px_rgb(0_0_0/0.12)] ring-1 ring-borda' : 'text-texto-suave hover:text-texto'}`}
                  >
                    {i.nome}
                  </button>
                ))}
              </div>
            </fieldset>
          </form>
        )}
        <ul className="mt-6 grid gap-2 sm:grid-cols-2">
          {usuarios.ativos().map((u) => {
            const deles = atribuicoes.ativos().filter((a) => a.usuario_email === u.email);
            const nome = (nomeUsuario.get(u.email) ?? u.email).replace(/\s*\(fictíci[oa]\)/, '');
            // Não repete o perfil quando ele é o próprio nome do cartão (ex.: "Financeiro · Financeiro").
            const perfis = deles
              .map((a) => [nomePerfil.get(a.perfil) ?? a.perfil, a.escopo ? (nomeEscopo.get(a.escopo) ?? a.escopo) : null] as const)
              .map(([p, e]) => [p.toLowerCase() === nome.toLowerCase() ? null : p, e].filter(Boolean).join(' · '))
              .filter(Boolean)
              .join(', ');
            return (
              <li key={u.id}>
                <form action={entrarNaDemonstracao} className="h-full">
                  <input type="hidden" name="email" value={u.email} />
                  <input type="hidden" name="nome" value={nomeUsuario.get(u.email) ?? u.email} />
                  <BotaoEnviar
                    variante="secundario"
                    enviando="Entrando…"
                    className="!h-full !w-full !flex-col !items-start !justify-start !gap-0.5 !rounded-lg !px-4 !py-3 text-left !font-normal"
                  >
                    <span className="font-semibold text-texto">{nome}</span>
                    {(perfis || !deles.length) && <span className="text-sm text-destaque">{perfis || 'Sem perfil'}</span>}
                    <span className="text-sm text-texto-suave">{deles.map((a) => O_QUE_VE[a.perfil]).filter(Boolean)[0] ?? ''}</span>
                  </BotaoEnviar>
                </form>
              </li>
            );
          })}
        </ul>
        <p className="mt-8 text-sm text-texto-suave">
          Opera o Elo?{' '}
          <a href="/rede" className="font-semibold text-destaque hover:underline">
            Entrar na Administração da rede
          </a>
        </p>
      </div>
    </Moldura>
  );
}
