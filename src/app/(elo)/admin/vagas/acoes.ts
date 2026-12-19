'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ErroPermissao } from '@/nucleo/acesso/autorizador';
import { ErroConflito } from '@/nucleo/dados/tabela';
import { abrirVaga, avancarEtapa, decidirCandidatura, encerrarVaga, voltarEtapa } from '@/modulos/talentos/aplicacao/vagas';
import { ErroTalentos } from '@/modulos/talentos/dominio/regras';
import type { ResultadoAcao } from '@/ui/formulario-com-erro';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { usuarioLogado } from '@/plataforma/sessao';
import { talentosDisponivel } from '@/plataforma/talentos';

const texto = (f: FormData, campo: string) => String(f.get(campo) ?? '').trim();
const numero = (f: FormData, campo: string) => Number(texto(f, campo));
const comMensagem = (pagina: string, chave: 'ok' | 'erro', mensagem: string) => `${pagina}${pagina.includes('?') ? '&' : '?'}${chave}=${encodeURIComponent(mensagem)}`;

type Contexto = { quem: NonNullable<Awaited<ReturnType<typeof usuarioLogado>>>['autorizador']; app: Awaited<ReturnType<typeof obterAplicacao>> };

async function executar(destino: string, sucesso: string, agir: (c: Contexto) => Promise<unknown>): Promise<ResultadoAcao> {
  const usuario = await usuarioLogado();
  if (!usuario) redirect('/entrar');
  const app = await obterAplicacao();
  if (!talentosDisponivel(app)) redirect('/admin/vagas');
  try {
    await agir({ quem: usuario.autorizador, app });
  } catch (erro) {
    if (erro instanceof ErroConflito) return { erro: 'A candidatura mudou enquanto você olhava. Confira e tente de novo.' };
    if (erro instanceof ErroTalentos || erro instanceof ErroPermissao) return { erro: erro.message };
    throw erro;
  }
  revalidatePath('/admin/vagas', 'layout');
  redirect(comMensagem(destino, 'ok', sucesso));
}

export async function acaoAbrirVaga(f: FormData) {
  const tipo = texto(f, 'tipo') === 'banco_talentos' ? 'banco_talentos' : 'vaga';
  return executar('/admin/vagas', 'Vaga aberta.', ({ app, quem }) =>
    abrirVaga(app.planilhas, quem, {
      titulo: texto(f, 'titulo'),
      cargoId: texto(f, 'cargo_id'),
      tipo,
      modeloId: tipo === 'vaga' ? texto(f, 'modelo_id') : undefined,
      area: texto(f, 'area'),
      servico: texto(f, 'servico'),
      descricao: texto(f, 'descricao'),
    }),
  );
}

export async function acaoEncerrarVaga(f: FormData) {
  return executar('/admin/vagas', 'Vaga encerrada. As candidaturas em andamento foram marcadas como encerradas.', ({ app, quem }) => encerrarVaga(app.planilhas, quem, texto(f, 'id'), numero(f, 'versao')));
}

/** `movimento`: avancar, voltar, aprovado ou reprovado. */
export async function acaoMoverCandidatura(f: FormData) {
  const vagaId = texto(f, 'vaga_id');
  const id = texto(f, 'id');
  const movimento = texto(f, 'movimento');
  const destino = `/admin/vagas/${vagaId}/candidato/${id}`;
  const versao = numero(f, 'versao');
  const dados = { motivo: texto(f, 'motivo') };
  const sucesso = { avancar: 'Candidatura avançou de etapa.', voltar: 'Candidatura voltou uma etapa.', aprovado: 'Candidatura aprovada.', reprovado: 'Candidatura encerrada sem seguir.' }[movimento] ?? 'Feito.';
  return executar(destino, sucesso, ({ app, quem }) => {
    if (movimento === 'avancar') return avancarEtapa(app.planilhas, quem, id, versao, dados);
    if (movimento === 'voltar') return voltarEtapa(app.planilhas, quem, id, versao, dados);
    if (movimento === 'aprovado' || movimento === 'reprovado') return decidirCandidatura(app.planilhas, quem, id, versao, movimento, dados);
    throw new ErroTalentos('Movimento desconhecido.');
  });
}
