'use server';

import { redirect } from 'next/navigation';
import { codigoDaConferencia, conferirConexaoDoBanco, PERMISSAO_CONFERIR_BANCO } from '@/nucleo/banco/conferir-conexao';
import { obterAplicacao } from '@/plataforma/aplicacao';
import { fabricaDeBancos, regiaoDosBancos } from '@/plataforma/bancos';
import { configGeral } from '@/plataforma/instituicao';
import { usuarioLogado } from '@/plataforma/sessao';

export async function conferirConexaoAgora() {
  const usuario = await usuarioLogado();
  if (!usuario?.autorizador.temPermissao(PERMISSAO_CONFERIR_BANCO)) redirect('/');
  const app = await obterAplicacao();
  let fabrica = null;
  try {
    fabrica = fabricaDeBancos(configGeral());
  } catch {
    // Chave do Neon não cadastrada: a conferência explica.
  }
  const r = await conferirConexaoDoBanco(
    app.planilhas,
    usuario.autorizador,
    fabrica,
    { codigo: app.instituicao.codigo, bancoProjeto: app.instituicao.bancoProjeto, bancoConexao: app.instituicao.bancoConexao },
    { regiao: regiaoDosBancos() },
  );
  redirect(`/admin/banco?resultado=${encodeURIComponent(codigoDaConferencia(r))}&hora=${encodeURIComponent(r.hora)}`);
}
