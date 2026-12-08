'use server';

import { redirect } from 'next/navigation';
import { ErroArmazenamento } from '@/nucleo/armazenamento/armazenamento';
import { registrarAuditoria } from '@/nucleo/auditoria/auditoria';
import { prepararEstrutura } from '@/nucleo/estrutura/preparar';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { configGeral } from '@/plataforma/instituicao';
import { esquecerSituacaoDaEstrutura } from '@/plataforma/estrutura';
import { ESTRUTURA_DOS_MODULOS } from '@/plataforma/registro-modulos';
import { usuarioLogado } from '@/plataforma/sessao';

export async function prepararEstruturaAgora() {
  const usuario = await usuarioLogado();
  if (!usuario?.autorizador.temPermissao('core.organizacao.gerenciar')) redirect('/');
  // Com a Rede (ADR-018), só a Administração da rede prepara a estrutura.
  if (configGeral().rede) redirect('/admin/estrutura');
  const app = await obterAplicacao();

  let r;
  try {
    r = await prepararEstrutura(app.planilhas, ESTRUTURA_DOS_MODULOS, usuario.email, app.instituicao.unidades);
  } catch (erro) {
    if (!(erro instanceof ErroArmazenamento)) throw erro;
    redirect(`/admin/estrutura?resultado=${encodeURIComponent(`Não foi possível aplicar a atualização: ${erro.message}`)}`);
  }
  await esquecerSituacaoDaEstrutura();
  await registrarAuditoria(app.planilhas, {
    usuario: usuario.email,
    acao: 'estrutura',
    entidade: 'configuracao',
    detalhes: { registrosIniciais: r.registrosIniciais, ajustes: r.ajustes },
  });
  const texto =
    r.registrosIniciais === 0 && r.ajustes.length === 0
      ? 'Tudo já estava em dia. Nada foi alterado.'
      : `Registros gravados: ${r.registrosIniciais}.${r.ajustes.length ? ` Ajustes: ${r.ajustes.join('; ')}.` : ''}`;
  redirect(`/admin/estrutura?resultado=${encodeURIComponent(texto)}`);
}
