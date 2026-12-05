import { describe, expect, it } from 'vitest';
import { lerMeuCurriculo, registrarArquivoEnviado, salvarMeuCurriculo, type DadosDoCurriculo } from '../aplicacao/curriculo';
import { ArquivosMemoria } from '@/nucleo/armazenamento/arquivos';
import { ErroAcessoCandidato } from '../dominio/regras';
import { abrir, AGORA, candidatoConfirmado, ErroConflito } from './apoio';

const dados = (extra: Partial<DadosDoCurriculo> = {}): DadosDoCurriculo => ({
  versao: null,
  resumo: 'Resumo de exemplo',
  telefone: '000',
  cidade: 'Cidade de exemplo',
  formacoes: [{ curso: 'Curso de exemplo', instituicao_ensino: 'Escola de exemplo', nivel: 'medio', situacao: 'concluido', inicio: '2018-01-01', fim: '2020-12-01' }],
  experiencias: [{ empresa: 'Empresa de exemplo', cargo: 'Cargo de exemplo', atividades: 'Atividades', inicio: '2021-01-01', fim: null }],
  ...extra,
});

describe('Meu currículo', () => {
  it('grava e lê o próprio currículo', async () => {
    const a = await abrir();
    const c = await candidatoConfirmado(a);
    await salvarMeuCurriculo(a.p, c.sessao, dados(), AGORA);
    const m = await lerMeuCurriculo(a.p, c.sessao);
    expect(m.curriculo).toMatchObject({ resumo: 'Resumo de exemplo', cidade: 'Cidade de exemplo', versao: 1 });
    expect(m.formacoes).toHaveLength(1);
    expect(m.experiencias[0]).toMatchObject({ cargo: 'Cargo de exemplo', fim: null });
  });

  it('candidato A nunca lê nem grava o currículo de B', async () => {
    const a = await abrir();
    const x = await candidatoConfirmado(a, 'candidato1@exemplo.invalid');
    const y = await candidatoConfirmado(a, 'candidato2@exemplo.invalid');
    await salvarMeuCurriculo(a.p, y.sessao, dados({ resumo: 'só do B' }), AGORA);
    const doB = (await lerMeuCurriculo(a.p, y.sessao)).formacoes[0];
    // A só enxerga o que é dele.
    expect((await lerMeuCurriculo(a.p, x.sessao)).curriculo).toBeNull();
    expect((await lerMeuCurriculo(a.p, x.sessao)).formacoes).toHaveLength(0);
    // A tenta mexer no item de B informando o id dele: recusado, nada muda.
    await expect(
      salvarMeuCurriculo(a.p, x.sessao, dados({ formacoes: [{ id: doB.id, curso: 'Invadido', instituicao_ensino: '', nivel: 'medio', situacao: 'concluido', inicio: null, fim: null }] }), AGORA),
    ).rejects.toThrow(/não foi encontrado/);
    const depois = await lerMeuCurriculo(a.p, y.sessao);
    expect(depois.formacoes[0].curso).toBe('Curso de exemplo');
    expect(depois.curriculo?.resumo).toBe('só do B');
  });

  it('duas gravações com a mesma versão: só uma vale', async () => {
    const a = await abrir();
    const c = await candidatoConfirmado(a);
    await salvarMeuCurriculo(a.p, c.sessao, dados(), AGORA);
    const v = (await lerMeuCurriculo(a.p, c.sessao)).curriculo!.versao;
    const r = await Promise.allSettled([
      salvarMeuCurriculo(a.p, c.sessao, dados({ versao: v, resumo: 'Um' }), AGORA),
      salvarMeuCurriculo(a.p, c.sessao, dados({ versao: v, resumo: 'Dois' }), AGORA),
    ]);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect((r.find((x) => x.status === 'rejected') as PromiseRejectedResult).reason).toBeInstanceOf(ErroConflito);
  });

  it('retirar item da lista o encerra (nada é apagado)', async () => {
    const a = await abrir();
    const c = await candidatoConfirmado(a);
    await salvarMeuCurriculo(a.p, c.sessao, dados(), AGORA);
    const m = await lerMeuCurriculo(a.p, c.sessao);
    await salvarMeuCurriculo(a.p, c.sessao, dados({ versao: m.curriculo!.versao, formacoes: [] }), AGORA);
    expect((await lerMeuCurriculo(a.p, c.sessao)).formacoes).toHaveLength(0);
    const linhas = await a.banco.consultar<{ ativo: boolean }>('SELECT ativo FROM talentos.formacoes');
    expect(linhas).toEqual([{ ativo: false }]);
  });

  it('confere formação e experiência (curso, datas e período)', async () => {
    const a = await abrir();
    const c = await candidatoConfirmado(a);
    const f = dados().formacoes[0];
    await expect(salvarMeuCurriculo(a.p, c.sessao, dados({ formacoes: [{ ...f, curso: ' ' }] }), AGORA)).rejects.toThrow(/curso/);
    await expect(salvarMeuCurriculo(a.p, c.sessao, dados({ formacoes: [{ ...f, inicio: '2020-05-01', fim: '2019-01-01' }] }), AGORA)).rejects.toThrow(/antes do início/);
    await expect(salvarMeuCurriculo(a.p, c.sessao, dados({ experiencias: [{ ...dados().experiencias[0], inicio: '31/12/2020' }] }), AGORA)).rejects.toThrow(/datas válidas/);
  });

  it('sessão de colaborador (ou ausente) não entra nos casos de uso do candidato', async () => {
    const a = await abrir();
    const c = await candidatoConfirmado(a);
    for (const s of [{ tipo: 'colaborador', candidatoId: c.id }, null, { tipo: 'candidato' }]) {
      await expect(lerMeuCurriculo(a.p, s)).rejects.toBeInstanceOf(ErroAcessoCandidato);
      await expect(salvarMeuCurriculo(a.p, s, dados(), AGORA)).rejects.toBeInstanceOf(ErroAcessoCandidato);
    }
  });

  it('guarda o arquivo (PDF ou Word, até 5 MB) sem expor o código do Drive', async () => {
    const a = await abrir();
    const c = await candidatoConfirmado(a);
    const arquivos = new ArquivosMemoria();
    const { url } = await arquivos.iniciarEnvio({ nome: 'x', tipo: 'application/pdf', tamanho: 3, origem: 'x' });
    const guardado = arquivos.receber(url.split('/').pop()!, new Uint8Array([1, 2, 3]));
    await registrarArquivoEnviado(a.p, c.sessao, arquivos, { arquivoId: guardado.id, nomeOriginal: 'meu.pdf' }, AGORA);
    const m = await lerMeuCurriculo(a.p, c.sessao);
    expect(m.arquivo).toMatchObject({ nome: 'meu.pdf', tipo: 'pdf' });
    expect(JSON.stringify(m)).not.toContain(guardado.id);
    // tipo fora de PDF/Word é recusado
    const { url: u2 } = await arquivos.iniciarEnvio({ nome: 'y', tipo: 'image/png', tamanho: 3, origem: 'x' });
    const g2 = arquivos.receber(u2.split('/').pop()!, new Uint8Array([1, 2, 3]));
    await expect(registrarArquivoEnviado(a.p, c.sessao, arquivos, { arquivoId: g2.id, nomeOriginal: 'f.png' }, AGORA)).rejects.toThrow(/PDF ou Word/);
  });
});

