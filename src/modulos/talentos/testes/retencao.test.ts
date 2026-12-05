import { describe, expect, it } from 'vitest';
import { ArquivosMemoria } from '@/nucleo/armazenamento/arquivos';
import { entrar } from '../aplicacao/conta';
import { registrarArquivoEnviado, salvarMeuCurriculo } from '../aplicacao/curriculo';
import { anonimizarVencidos } from '../aplicacao/retencao';
import { abrir, AGORA, candidatoConfirmado } from './apoio';

const em = (meses: number) => {
  const d = new Date(AGORA);
  d.setUTCMonth(d.getUTCMonth() + meses);
  return d;
};

async function comTudo() {
  const a = await abrir();
  const c = await candidatoConfirmado(a);
  const arquivos = new ArquivosMemoria();
  await salvarMeuCurriculo(
    a.p,
    c.sessao,
    {
      versao: null, resumo: 'Resumo', telefone: '000', cidade: 'Cidade',
      formacoes: [{ curso: 'Curso', instituicao_ensino: 'Escola', nivel: 'graduacao', situacao: 'cursando', inicio: '2020-01-01', fim: null }],
      experiencias: [{ empresa: 'Empresa', cargo: 'Cargo', atividades: 'Atividades', inicio: '2019-01-01', fim: '2020-01-01' }],
    },
    AGORA,
  );
  const { url } = await arquivos.iniciarEnvio({ nome: 'x', tipo: 'application/pdf', tamanho: 3, origem: 'x' });
  const g = arquivos.receber(url.split('/').pop()!, new Uint8Array([1, 2, 3]));
  await registrarArquivoEnviado(a.p, c.sessao, arquivos, { arquivoId: g.id, nomeOriginal: 'meu.pdf' }, AGORA);
  return { a, c, arquivos, arquivoId: g.id };
}

describe('retenção de 24 meses', () => {
  it('quem teve atividade nos últimos 24 meses fica como está', async () => {
    const { a, arquivos } = await comTudo();
    expect(await anonimizarVencidos(a.p, arquivos, em(23))).toEqual({ anonimizados: 0, falhas: 0 });
  });

  it('anonimiza o vencido, deixa só nível, situação e datas e apaga o arquivo do Drive', async () => {
    const { a, c, arquivos, arquivoId } = await comTudo();
    expect(await anonimizarVencidos(a.p, arquivos, em(25))).toEqual({ anonimizados: 1, falhas: 0 });
    const q = (sql: string) => a.banco.consultar<Record<string, unknown>>(sql);
    expect((await q('SELECT nome, email, senha_hash, confirmado, anonimizado_em IS NOT NULL AS anon FROM talentos.candidatos'))[0]).toEqual({ nome: 'Candidato anônimo', email: null, senha_hash: null, confirmado: false, anon: true });
    expect((await q('SELECT resumo, telefone, cidade FROM talentos.curriculos'))[0]).toEqual({ resumo: null, telefone: null, cidade: null });
    expect((await q('SELECT curso, instituicao_ensino, nivel, situacao FROM talentos.formacoes'))[0]).toEqual({ curso: null, instituicao_ensino: null, nivel: 'graduacao', situacao: 'cursando' });
    expect((await q('SELECT empresa, cargo, atividades, inicio::text AS inicio FROM talentos.experiencias'))[0]).toEqual({ empresa: null, cargo: null, atividades: null, inicio: '2019-01-01' });
    expect((await q('SELECT drive_id, nome_original, apagado_em IS NOT NULL AS apagado FROM talentos.arquivos_curriculo'))[0]).toEqual({ drive_id: null, nome_original: null, apagado: true });
    expect(await arquivos.conferir(arquivoId)).toBeNull();
    await expect(entrar(a.p, { email: c.email, senha: c.senha }, a.ctx)).rejects.toThrow(/incorretos/);
  });

  it('é repetível: a segunda rodada não faz nada', async () => {
    const { a, arquivos } = await comTudo();
    await anonimizarVencidos(a.p, arquivos, em(25));
    expect(await anonimizarVencidos(a.p, arquivos, em(26))).toEqual({ anonimizados: 0, falhas: 0 });
  });

  it('falha do Drive não altera o banco e a rotina tenta de novo', async () => {
    const { a, c, arquivos } = await comTudo();
    const quebrado = Object.assign(Object.create(arquivos), { apagar: async () => { throw new Error('Drive fora do ar'); } });
    expect(await anonimizarVencidos(a.p, quebrado, em(25))).toEqual({ anonimizados: 0, falhas: 1 });
    const [linha] = await a.banco.consultar<{ nome: string; email: string; resumo: string }>('SELECT c.nome, c.email, u.resumo FROM talentos.candidatos c JOIN talentos.curriculos u ON u.candidato_id = c.id');
    expect(linha).toEqual({ nome: 'Candidato 1', email: c.email, resumo: 'Resumo' });
    expect(await anonimizarVencidos(a.p, arquivos, em(25))).toEqual({ anonimizados: 1, falhas: 0 });
  });

  it('a entrada recente conta como atividade', async () => {
    const { a, c, arquivos } = await comTudo();
    await entrar(a.p, { email: c.email, senha: c.senha }, { ...a.ctx, agora: em(20) });
    expect(await anonimizarVencidos(a.p, arquivos, em(25))).toEqual({ anonimizados: 0, falhas: 0 });
  });
});
