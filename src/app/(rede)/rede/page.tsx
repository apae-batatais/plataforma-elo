import type { Metadata } from 'next';
import { caminhoDoTalentos } from '@/plataforma/caminho-talentos';
import { vitrineDisponivel } from '@/plataforma/vitrine-talentos';
import { redirect } from 'next/navigation';
import { ENDERECO_DO_ARQUIVO } from '@/nucleo/armazenamento/pastas';
import type { SituacaoDoBanco } from '@/nucleo/banco/provisionar';
import { situacaoDoBancoDaInstituicao } from '@/nucleo/rede/banco-da-instituicao';
import { conferirInstituicao, painelDaRede, type ConferenciaInstituicao } from '@/nucleo/rede/rede';
import { configGeral } from '@/plataforma/instituicao';
import { fabricaDeBancos } from '@/plataforma/bancos';
import { ESTRUTURA_DOS_MODULOS } from '@/plataforma/registro-modulos';
import { administradorDaRedeLogado } from '@/plataforma/sessao-rede';
import { assinaturasDaRede, contagemDeAtencao, hojeEmBrasilia, novoVencimento, type SituacaoDoPagamento } from '@/nucleo/rede/assinatura';
import { NOME_DO_CICLO, NOME_DO_PLANO } from '@/nucleo/rede/planos';
import { Aviso } from '@/ui/aviso';
import { Campo, estiloEntrada } from '@/ui/campo';
import { Botao, LinkBotao, pequeno } from '@/ui/botao';
import { BotaoEnviar } from '@/ui/botao-enviar';
import { FormularioConfirmado } from '@/ui/confirmar';
import { IconeEditar, IconeMais } from '@/ui/icones';
import { JanelaFormulario } from '@/ui/janela';
import { CabecalhoPagina, Etiqueta } from '@/ui/pagina';
import { TabelaDados } from '@/ui/tabela-dados';
import {
  acaoAtualizarBanco,
  acaoCriarBanco,
  acaoEmailDeTeste,
  acaoMarcarPagamento,
  acaoSalvarAssinatura,
  acaoMudarSituacao,
  acaoPrepararEstrutura,
  acaoPrepararEstruturaDeTodas,
  acaoSalvarInstituicao,
} from './acoes';
import { avisoDeEstrutura } from './estrutura-das-instituicoes';
import { FormularioAssinatura } from './formulario-assinatura';
import { FormularioInstituicao } from './formulario-instituicao';
import { bancoDaInstituicao } from './planilhas-da-instituicao';
import { NumeroQueConta } from '@/ui/numero-que-conta';

export const metadata: Metadata = { title: 'Instituições' };

const SITUACAO = {
  preparacao: 'Em preparação',
  ativa: 'Ativa',
  suspensa: 'Suspensa',
} as const;
const COR = { preparacao: 'info', ativa: 'sucesso', suspensa: 'erro' } as const;
const PAGAMENTO: Record<SituacaoDoPagamento, { texto: string; tipo: 'sucesso' | 'atencao' | 'erro' | 'info' | 'neutro' }> = {
  em_dia: { texto: 'Em dia', tipo: 'sucesso' },
  vence_hoje: { texto: 'Vence hoje', tipo: 'atencao' },
  em_tolerancia: { texto: 'Em tolerância', tipo: 'atencao' },
  vencida: { texto: 'Vencida', tipo: 'erro' },
  isenta: { texto: 'Isenta', tipo: 'neutro' },
  sem_pagamento: { texto: 'Sem pagamento', tipo: 'info' },
};
const dataBr = (d: string | null) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '—');
const BANCO = {
  sem_banco: {
    tipo: 'atencao',
    titulo: 'Banco ainda não criado',
    texto: 'Esta instituição ainda não tem onde guardar os dados. Criar o banco leva alguns minutos; em seguida o Elo grava a configuração inicial.',
  },
  em_dia: { tipo: 'sucesso', titulo: 'Banco em dia', texto: 'O banco da instituição existe e tem todas as atualizações desta versão do Elo.' },
  migracao_pendente: {
    tipo: 'atencao',
    titulo: 'Banco desatualizado',
    texto: 'O Elo trouxe atualizações do banco que ainda não foram aplicadas. Enquanto isso, a instituição vê "O Elo está sendo atualizado".',
  },
  erro: {
    tipo: 'erro',
    titulo: 'Não foi possível conferir o banco',
    texto: 'O banco não respondeu. Tente de novo em alguns minutos; se continuar, avise o DevOps.',
  },
} as const;
const ESTRUTURA = {
  em_dia: { tipo: 'sucesso', titulo: 'Tudo certo' },
  desatualizada: { tipo: 'atencao', titulo: 'Falta aplicar a atualização' },
  nao_preparada: { tipo: 'atencao', titulo: 'Banco ainda sem conferência' },
  sem_acesso: { tipo: 'erro', titulo: 'Sem acesso ao banco' },
} as const;

export default async function Instituicoes({ searchParams }: { searchParams: Promise<{ editar?: string; conferir?: string; plano?: string }> }) {
  const sp = await searchParams;
  const adm = await administradorDaRedeLogado();
  if (!adm) redirect('/rede/entrar');
  const painel = await painelDaRede(adm.app.planilhas, adm.autorizador);
  const emEdicao = sp.editar ? painel.instituicoes.find((i) => i.id === sp.editar) : undefined;
  const hoje = hojeEmBrasilia();
  const assinaturas = await assinaturasDaRede(adm.app.planilhas, adm.autorizador, hoje);
  const atencao = contagemDeAtencao(assinaturas.values());
  const noPlano = sp.plano ? painel.instituicoes.find((i) => i.id === sp.plano) : undefined;
  const aConferir = sp.conferir ? painel.instituicoes.find((i) => i.id === sp.conferir) : undefined;
  let conferencia: ConferenciaInstituicao | null = null;
  if (aConferir) {
    conferencia = await conferirInstituicao(adm.autorizador, await bancoDaInstituicao(adm, aConferir), aConferir, ESTRUTURA_DOS_MODULOS, adm.app.pastas);
  }
  const banco: SituacaoDoBanco | null = aConferir
    ? await situacaoDoBancoDaInstituicao(adm.app.planilhas, adm.autorizador, fabricaDeBancos(configGeral()), aConferir.id).catch(() => ({
        situacao: 'erro' as const,
      }))
    : null;
  const podePreparar = banco?.situacao === 'em_dia' && (conferencia?.pasta?.ok ?? true);
  // Aviso "Estrutura desatualizada" na lista (suspensas ficam de fora).
  const avisos = new Map(
    await Promise.all(painel.instituicoes.filter((i) => i.situacao !== 'suspensa').map(async (i) => [i.id, await avisoDeEstrutura(adm, i)] as const)),
  );
  const desatualizadas = [...avisos.values()].filter((a) => a.desatualizada).length;
  const contagem = (s: keyof typeof SITUACAO) => painel.instituicoes.filter((i) => i.situacao === s).length;

  return (
    <div className="space-y-6">
      <CabecalhoPagina
        titulo="Instituições"
        descricao="As instituições que usam o Elo. Todas entram pelo mesmo endereço do Elo; depois do login, o Elo descobre a instituição da pessoa. Cada uma guarda os dados no próprio banco."
        acoes={
          <div className="flex flex-wrap gap-2">
            {painel.instituicoes.some((i) => i.situacao !== 'suspensa') && (
              <FormularioConfirmado
                acao={acaoPrepararEstruturaDeTodas}
                rotulo="Aplicar atualização em todas"
                variante="secundario"
                pequeno
                perigoso={false}
                titulo="Aplicar a atualização em todas as instituições?"
                mensagem="Grava, no banco de cada instituição ativa ou em preparação, os perfis e as permissões que esta versão do Elo trouxe. Nada é apagado nem alterado. Use depois de cada atualização do Elo. Pode levar alguns segundos por instituição."
                confirmar="Aplicar em todas"
              />
            )}
            <JanelaFormulario
              rotulo={
                <>
                  <IconeMais tamanho={16} /> Cadastrar instituição
                </>
              }
              className={pequeno}
              larga
              titulo="Cadastrar instituição"
              descricao="Ela começa em preparação: ninguém entra até você ativar."
            >
              <FormularioInstituicao acao={acaoSalvarInstituicao} />
            </JanelaFormulario>
          </div>
        }
      />

      {emEdicao && (
        <JanelaFormulario rotulo={null} abrirAoCarregar voltarPara="/rede" larga titulo={`Alterar ${emEdicao.nome}`}>
          <FormularioInstituicao acao={acaoSalvarInstituicao} instituicao={emEdicao} />
        </JanelaFormulario>
      )}

      {noPlano && (
        <JanelaFormulario
          rotulo={null}
          abrirAoCarregar
          voltarPara="/rede"
          titulo={`Plano e cobrança: ${noPlano.nome}`}
          descricao="Plano, ciclo e complementos valem na hora. O vencimento só muda ao marcar um pagamento."
        >
          <FormularioAssinatura acao={acaoSalvarAssinatura} codigo={noPlano.codigo} atual={assinaturas.get(noPlano.codigo)} />
        </JanelaFormulario>
      )}

      {aConferir && conferencia && (
        <section aria-label={`Conferência da ${aConferir.nome}`} className="space-y-3 rounded-cartao border border-borda bg-superficie p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Conferência: {aConferir.nome}</h2>
              <p className="text-sm text-texto-suave">
                Confere a pasta de anexos, o banco e a configuração inicial, sem ler dados de pessoas e sem gravar nada.
              </p>
            </div>
            <LinkBotao href="/rede" variante="secundario" className={pequeno}>
              Fechar
            </LinkBotao>
          </div>
          {conferencia.pasta && (
            <p className="flex gap-2 text-sm">
              <span aria-hidden="true" className={conferencia.pasta.ok ? 'text-sucesso' : 'text-erro'}>
                {conferencia.pasta.ok ? '✓' : '✕'}
              </span>
              <span>{conferencia.pasta.mensagem}</span>
            </p>
          )}
          {conferencia.anexos && (
            <p className="flex flex-wrap gap-2 text-sm">
              <span
                aria-hidden="true"
                className={conferencia.anexos.situacao === 'sera_criada' ? 'text-texto-suave' : conferencia.anexos.ok ? 'text-sucesso' : 'text-erro'}
              >
                {conferencia.anexos.situacao === 'sera_criada' ? '○' : conferencia.anexos.ok ? '✓' : '✕'}
              </span>
              <span>{conferencia.anexos.mensagem}</span>
              {conferencia.anexos.id && conferencia.anexos.situacao === 'criada' && (
                <a href={ENDERECO_DO_ARQUIVO(conferencia.anexos.id, 'pasta')} target="_blank" rel="noreferrer" className="text-destaque hover:underline">
                  Abrir
                </a>
              )}
            </p>
          )}
          <Aviso tipo={ESTRUTURA[conferencia.estrutura].tipo} titulo={ESTRUTURA[conferencia.estrutura].titulo}>
            {conferencia.mensagemEstrutura}
          </Aviso>
          {banco && (
            <Aviso tipo={BANCO[banco.situacao].tipo} titulo={BANCO[banco.situacao].titulo}>
              {BANCO[banco.situacao].texto}
              {(banco.situacao === 'sem_banco' || banco.situacao === 'migracao_pendente') && (
                <form action={banco.situacao === 'sem_banco' ? acaoCriarBanco : acaoAtualizarBanco} className="mt-3">
                  <input type="hidden" name="id" value={aConferir.id} />
                  <BotaoEnviar
                    variante="primario"
                    className={pequeno}
                    enviando={banco.situacao === 'sem_banco' ? 'Criando o banco… pode levar alguns minutos' : 'Atualizando…'}
                  >
                    {banco.situacao === 'sem_banco' ? (aConferir.bancoProjeto ? 'Tentar de novo' : 'Criar banco') : 'Atualizar banco'}
                  </BotaoEnviar>
                </form>
              )}
            </Aviso>
          )}
          {podePreparar && (
            <form action={acaoPrepararEstrutura} className="flex flex-wrap items-center gap-3">
              <input type="hidden" name="id" value={aConferir.id} />
              <BotaoEnviar variante={conferencia.estrutura === 'em_dia' ? 'secundario' : 'primario'} className={pequeno} enviando="Aplicando…">
                {aConferir.pasta && conferencia.estrutura !== 'em_dia' ? 'Tentar de novo' : 'Aplicar atualização'}
              </BotaoEnviar>
              <span className="text-sm text-texto-suave">
                {aConferir.pasta ? 'Cria a pasta de anexos, se faltar, e grava ' : 'Grava '}a configuração inicial (unidades do cadastro, áreas, perfis e
                permissões). Nada é apagado, movido nem alterado.
              </span>
            </form>
          )}
          {aConferir.situacao === 'preparacao' && conferencia.estrutura === 'em_dia' && (
            <p className="text-sm">
              Tudo pronto: agora é só clicar em <strong>Ativar</strong> na linha da instituição.
            </p>
          )}
        </section>
      )}

      {painel.instituicoes.length === 0 ? (
        <Aviso tipo="info" titulo="Nenhuma instituição cadastrada ainda">
          Enquanto a rede estiver vazia, o Elo continua usando a instituição das variáveis da hospedagem. Cadastre a primeira com o botão acima e ative-a quando
          a conferência estiver em ordem.
        </Aviso>
      ) : (
        <>
          {desatualizadas > 0 && (
            <Aviso tipo="atencao" titulo={`Estrutura desatualizada em ${desatualizadas} ${desatualizadas === 1 ? 'instituição' : 'instituições'}`}>
              Falta banco, pasta de anexos ou configuração. Use <strong>Aplicar atualização em todas</strong> ou abra <strong>Conferir</strong> na instituição.
            </Aviso>
          )}
          {atencao.emAtraso + atencao.vencemEm7Dias > 0 && (
            <Aviso tipo="atencao" titulo="Pagamentos que pedem atenção">
              {atencao.emAtraso} em atraso · {atencao.vencemEm7Dias} {atencao.vencemEm7Dias === 1 ? 'vence' : 'vencem'} em 7 dias.
            </Aviso>
          )}
          <dl className="grid gap-3 sm:grid-cols-3">
            {(Object.keys(SITUACAO) as (keyof typeof SITUACAO)[]).map((s) => (
              <div key={s} className="rounded-cartao border border-borda bg-superficie px-4 py-3">
                <dt className="text-sm text-texto-suave">{SITUACAO[s]}</dt>
                <dd className="text-2xl font-bold tabular-nums">
                  <NumeroQueConta texto={String(contagem(s))} chave={`situacao:${s}`} />
                </dd>
              </div>
            ))}
          </dl>
          <TabelaDados
            legenda="Instituições da rede"
            colunas={[
              { chave: 'nome', rotulo: 'Instituição' },
              { chave: 'situacao', rotulo: 'Situação' },
              { chave: 'plano', rotulo: 'Plano' },
              { chave: 'vencimento', rotulo: 'Vencimento' },
              { chave: 'pagamento', rotulo: 'Pagamento' },
              { chave: 'dominio', rotulo: 'Domínio' },
              { chave: 'entrada', rotulo: 'Entrada pelo domínio', secundaria: true },
              { chave: 'acessos', rotulo: 'Acessos cadastrados', secundaria: true },
              { chave: 'acoes', rotulo: '', fixa: true, largura: 'w-80' },
            ]}
            linhas={painel.instituicoes.map((i) => ({
              id: i.id,
              destaque: i.id === aConferir?.id,
              valores: {
                nome: i.nome,
                situacao: SITUACAO[i.situacao],
                plano: assinaturas.get(i.codigo) ? NOME_DO_PLANO[assinaturas.get(i.codigo)!.plano] : '—',
                vencimento: dataBr(assinaturas.get(i.codigo)?.vencimento ?? null),
                pagamento: PAGAMENTO[assinaturas.get(i.codigo)?.situacao ?? 'isenta'].texto,
                dominio: i.dominio,
                entrada: i.entradaPorDominio === false ? 'não' : 'sim',
                acessos: String(i.acessos),
              },
              celulas: {
                nome: (
                  <>
                    <span className="font-semibold">{i.nome}</span>
                    <span className="block text-xs text-texto-suave">{i.codigo}</span>
                    {vitrineDisponivel(i.situacao, assinaturas.get(i.codigo)) && (
                      <a href={caminhoDoTalentos(i.codigo, '/talentos-vagas')} target="_blank" rel="noopener" className="block text-xs font-semibold text-destaque hover:underline">
                        Abrir a vitrine de vagas
                      </a>
                    )}
                    <span className="mt-1 block">
                      <Etiqueta tipo={i.bancoConexao ? 'sucesso' : 'info'}>{i.bancoConexao ? 'Com banco' : 'Sem banco'}</Etiqueta>
                    </span>
                    {(!i.pasta || !i.remetenteEmail) && (
                      <span className="mt-1 flex flex-wrap gap-1">
                        {!i.pasta && <Etiqueta tipo="info">Sem arquivos</Etiqueta>}
                        {!i.remetenteEmail && <Etiqueta tipo="info">Avisos só no Elo</Etiqueta>}
                      </span>
                    )}
                    {avisos.get(i.id)?.desatualizada && (
                      <span className="mt-1 block">
                        <Etiqueta tipo="atencao">Estrutura desatualizada</Etiqueta>
                        <span className="block text-xs text-texto-suave">{avisos.get(i.id)?.faltas.join('; ')}</span>
                      </span>
                    )}
                  </>
                ),
                situacao: <Etiqueta tipo={COR[i.situacao]}>{SITUACAO[i.situacao]}</Etiqueta>,
                plano: assinaturas.get(i.codigo) ? (
                  <span className="text-sm">
                    {NOME_DO_PLANO[assinaturas.get(i.codigo)!.plano]}
                    <span className="block text-xs text-texto-suave">{NOME_DO_CICLO[assinaturas.get(i.codigo)!.ciclo]}</span>
                  </span>
                ) : (
                  <span className="text-sm text-texto-suave">Sem plano</span>
                ),
                pagamento: (
                  <Etiqueta tipo={PAGAMENTO[assinaturas.get(i.codigo)?.situacao ?? 'isenta'].tipo}>
                    {PAGAMENTO[assinaturas.get(i.codigo)?.situacao ?? 'isenta'].texto}
                  </Etiqueta>
                ),
                entrada: <span className="text-sm">{i.entradaPorDominio === false ? 'Não' : 'Sim'}</span>,
                acessos: <span className="text-sm">{i.acessos}</span>,
                acoes: (
                  // Duas linhas fixas (decisão da Diretoria, #422): pagamento e plano em cima; conferência, cadastro e situação embaixo.
                  <div className="flex flex-col items-end gap-1">
                    <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                      {assinaturas.get(i.codigo) && (
                        <FormularioConfirmado
                          acao={acaoMarcarPagamento}
                          campos={{ codigo: i.codigo }}
                          rotulo="Marcar pagamento"
                          variante="primario"
                          pequeno
                          perigoso={false}
                          titulo={`Marcar pagamento de ${i.nome}`}
                          mensagem={`Com o recebimento de hoje, o novo vencimento será ${dataBr(novoVencimento(assinaturas.get(i.codigo)!.ciclo, hoje, assinaturas.get(i.codigo)!.vencimento))}. Para outra data, informe abaixo; o vencimento é calculado ao confirmar.`}
                          confirmar="Marcar pagamento"
                        >
                          <Campo rotulo="Data do recebimento" dica="Deixe em branco para usar hoje.">
                            <input name="recebidoEm" type="date" max={hoje} className={estiloEntrada} />
                          </Campo>
                          <Campo rotulo="Valor recebido (R$)" dica="Opcional; só para registro.">
                            <input name="valor" inputMode="decimal" placeholder="0,00" className={estiloEntrada} />
                          </Campo>
                        </FormularioConfirmado>
                      )}
                      <LinkBotao href={`/rede?plano=${i.id}`} scroll={false} variante="secundario" className={pequeno}>
                        Plano
                      </LinkBotao>
                      {assinaturas.get(i.codigo) && (
                        <LinkBotao href={`/rede/pagamentos/${i.codigo}`} variante="fantasma" className={pequeno}>
                          Pagamentos
                        </LinkBotao>
                      )}
                    </div>
                    <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                      <LinkBotao href={`/rede?conferir=${i.id}`} scroll={false} variante="secundario" className={pequeno}>
                        Conferir
                      </LinkBotao>
                      <LinkBotao href={`/rede?editar=${i.id}`} scroll={false} variante="icone" aria-label={`Alterar ${i.nome}`} title="Alterar">
                        <IconeEditar tamanho={16} />
                      </LinkBotao>
                      {i.remetenteEmail && (
                        <FormularioConfirmado
                          acao={acaoEmailDeTeste}
                          campos={{ id: i.id }}
                          rotulo="E-mail de teste"
                          variante="fantasma"
                          pequeno
                          perigoso={false}
                          titulo={`Enviar e-mail de teste da ${i.nome}?`}
                          mensagem={`Manda uma mensagem curta, de ${i.remetenteEmail}, só para o seu e-mail, para confirmar que o envio está funcionando.`}
                          confirmar="Enviar teste"
                        />
                      )}
                      {i.situacao === 'ativa' ? (
                        <FormularioConfirmado
                          acao={acaoMudarSituacao}
                          campos={{
                            id: i.id,
                            versao: i.versao,
                            situacao: 'suspensa',
                          }}
                          rotulo="Suspender"
                          variante="fantasma"
                          pequeno
                          titulo={`Suspender ${i.nome}?`}
                          mensagem="Ninguém da instituição consegue entrar até você reativar. Os dados continuam no banco dela; nada é apagado."
                          confirmar="Suspender"
                        />
                      ) : i.situacao === 'preparacao' && assinaturas.get(i.codigo) && !assinaturas.get(i.codigo)!.vencimento ? (
                        <Botao variante="fantasma" className={pequeno} disabled title="Marque o pagamento do primeiro ciclo antes de ativar">
                          Ativar
                        </Botao>
                      ) : (
                        <FormularioConfirmado
                          acao={acaoMudarSituacao}
                          campos={{
                            id: i.id,
                            versao: i.versao,
                            situacao: 'ativa',
                          }}
                          rotulo="Ativar"
                          variante="fantasma"
                          pequeno
                          perigoso={false}
                          titulo={`Ativar ${i.nome}?`}
                          mensagem={
                            i.situacao === 'preparacao'
                              ? 'Use Conferir antes (banco criado e atualização aplicada). Depois de ativar, a equipe entra pelo endereço do Elo.'
                              : 'A equipe volta a entrar pelo endereço do Elo.'
                          }
                          confirmar="Ativar"
                        />
                      )}
                    </div>
                  </div>
                ),
              },
            }))}
          />
        </>
      )}

      <details className="rounded-cartao border border-borda bg-superficie px-5 py-4 text-sm">
        <summary className="cursor-pointer font-semibold">Como trazer uma instituição para o Elo</summary>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5">
          <li>Cadastre a instituição aqui (ela começa em preparação).</li>
          <li>Não é preciso DNS, Netlify nem ajuste no login do Google: todas as instituições entram pelo mesmo endereço.</li>
          <li>
            A instituição cria um Drive compartilhado “Elo · nome da instituição” (só para fotos e vídeos), inclui a conta de serviço como Gerente de conteúdo e
            envia o link da pasta.
          </li>
          <li>Cole o link da pasta ao cadastrar (ou em Alterar). Ao salvar, o Elo confere a pasta e cria sozinho a pasta de anexos.</li>
          <li>Abra Conferir na instituição e clique em Criar banco. O Elo cria o banco e grava a configuração inicial.</li>
          <li>Se algo falhar, a tela mostra o motivo; corrija e tente de novo.</li>
          <li>
            Em <strong>Plano</strong>, escolha plano, ciclo e complementos. Depois de receber o primeiro pagamento (por fora do Elo), use{' '}
            <strong>Marcar pagamento</strong>: o vencimento é calculado e o botão Ativar é liberado.
          </li>
          <li>Com tudo em dia, clique em Ativar. O administrador inicial já entra pelo endereço do Elo com tudo pronto.</li>
          <li>Depois de cada atualização do Elo, use Atualizar banco (se pedir) e Aplicar atualização em todas.</li>
        </ol>
      </details>
    </div>
  );
}
