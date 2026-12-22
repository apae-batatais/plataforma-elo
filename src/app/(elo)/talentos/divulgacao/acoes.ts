'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { ErroPermissao } from '@/nucleo/acesso/autorizador';
import { ErroArquivo } from '@/nucleo/armazenamento/arquivos';
import { ErroConflito } from '@/nucleo/dados/tabela';
import { iniciarEnvioDeImagem, moverImagem, registrarImagem, retirarImagem, salvarBeneficios, salvarDepoimentos, salvarDivulgacao, salvarNumeros } from '@/modulos/talentos/aplicacao/divulgacao';
import { LIMITES_CONTEUDO } from '@/modulos/talentos/dominio/divulgacao';
import { ErroTalentos } from '@/modulos/talentos/dominio/regras';
import type { ResultadoAcao } from '@/ui/formulario-com-erro';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { usuarioLogado } from '@/plataforma/sessao';
import { talentosDisponivel } from '@/plataforma/talentos';

const texto = (f: FormData, campo: string) => String(f.get(campo) ?? '').trim();
const numero = (f: FormData, campo: string) => Number(texto(f, campo));
const LISTA = '/talentos/divulgacao';
const comMensagem = (chave: 'ok' | 'erro', mensagem: string) => `${LISTA}?${chave}=${encodeURIComponent(mensagem)}`;

async function contexto() {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  const app = await obterAplicacao();
  if (!talentosDisponivel(app)) redirect(LISTA);
  return { quem: usuario.autorizador, app };
}

const conhecido = (e: unknown) => e instanceof ErroTalentos || e instanceof ErroPermissao || e instanceof ErroArquivo;
const mensagemDe = (e: unknown) => (e instanceof ErroConflito ? 'A divulgação mudou enquanto você editava. Reabra a página e tente de novo.' : (e as Error).message);

/**
 * Executa o caso de uso e volta para a tela com a confirmação. Se a regra recusa: com `devolverErro`,
 * devolve a mensagem ao formulário (que a mostra sem apagar o que foi digitado); sem, volta com `?erro=`.
 */
async function executar(sucesso: string, agir: (c: Awaited<ReturnType<typeof contexto>>) => Promise<unknown>, devolverErro = false): Promise<ResultadoAcao> {
  const c = await contexto();
  let ir: string;
  try {
    await agir(c);
    ir = comMensagem('ok', sucesso);
  } catch (erro) {
    if (!conhecido(erro) && !(erro instanceof ErroConflito)) throw erro;
    if (devolverErro) return { erro: mensagemDe(erro) };
    ir = comMensagem('erro', mensagemDe(erro));
  }
  revalidatePath(LISTA, 'layout');
  redirect(ir);
}

export async function acaoSalvarDivulgacao(f: FormData) {
  const versao = texto(f, 'versao');
  return executar('Divulgação salva.', ({ app, quem }) =>
    salvarDivulgacao(app.planilhas, quem, { versao: versao ? Number(versao) : null, titulo: texto(f, 'titulo'), missao: texto(f, 'missao'), processoSeletivo: texto(f, 'processo_seletivo') }),
    true,
  );
}

const versaoDe = (f: FormData) => {
  const v = texto(f, 'versao');
  return v ? Number(v) : null;
};
/** Grupos fixos do formulário: campo `<prefixo>_<campo>_<k>`; quem monta a lista é o caso de uso. */
const grupos = <T,>(f: FormData, quantos: number, ler: (k: number) => T): T[] => Array.from({ length: quantos }, (_, k) => ler(k));

export async function acaoSalvarDepoimentos(f: FormData) {
  const itens = grupos(f, LIMITES_CONTEUDO.depoimentos, (k) => ({ nome: texto(f, `nome_${k}`), cargo: texto(f, `cargo_${k}`), texto: texto(f, `texto_${k}`), consentimento: f.get(`consentimento_${k}`) === 'on' }));
  return executar('Depoimentos salvos.', ({ app, quem }) => salvarDepoimentos(app.planilhas, quem, { versao: versaoDe(f), itens }), true);
}

export async function acaoSalvarNumeros(f: FormData) {
  const itens = grupos(f, LIMITES_CONTEUDO.numeros, (k) => ({ valor: texto(f, `valor_${k}`), legenda: texto(f, `legenda_${k}`) }));
  return executar('Números salvos.', ({ app, quem }) => salvarNumeros(app.planilhas, quem, { versao: versaoDe(f), itens }), true);
}

export async function acaoSalvarBeneficios(f: FormData) {
  const itens = grupos(f, LIMITES_CONTEUDO.beneficios, (k) => ({ texto: texto(f, `beneficio_${k}`) }));
  return executar('Benefícios salvos.', ({ app, quem }) => salvarBeneficios(app.planilhas, quem, { versao: versaoDe(f), itens }), true);
}

export async function acaoRetirarImagem(f: FormData) {
  return executar('Imagem retirada. Ela já não aparece na página pública.', ({ app, quem }) => retirarImagem(app.planilhas, quem, texto(f, 'id'), numero(f, 'versao')), true);
}

export async function acaoMoverImagem(f: FormData) {
  const sentido = texto(f, 'sentido') === 'descer' ? 'descer' : 'subir';
  await executar('Ordem das imagens atualizada.', ({ app, quem }) => moverImagem(app.planilhas, quem, texto(f, 'id'), numero(f, 'versao'), sentido));
}

/** Abre o envio de uma imagem: o navegador manda o arquivo direto para a pasta da instituição. */
export async function acaoIniciarEnvioImagem(a: { mime: string; tamanho: number }): Promise<{ url?: string; erro?: string }> {
  const { quem, app } = await contexto();
  const h = await headers();
  const origem = h.get('origin') ?? `https://${h.get('x-forwarded-host') ?? h.get('host')}`;
  try {
    return await iniciarEnvioDeImagem(app.planilhas, quem, app.arquivos, { ...a, origem });
  } catch (erro) {
    if (conhecido(erro)) return { erro: (erro as Error).message };
    throw erro;
  }
}

/** Guarda a imagem já enviada, com o texto alternativo. */
export async function acaoRegistrarImagem(a: { arquivoId: string; nomeOriginal: string; textoAlternativo: string }): Promise<{ erro?: string }> {
  const { quem, app } = await contexto();
  try {
    await registrarImagem(app.planilhas, quem, app.arquivos, a);
  } catch (erro) {
    if (conhecido(erro)) return { erro: (erro as Error).message };
    throw erro;
  }
  revalidatePath(LISTA, 'layout');
  return {};
}
