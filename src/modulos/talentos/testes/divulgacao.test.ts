import { describe, expect, it } from 'vitest';
import { ErroPermissao } from '@/nucleo/acesso/autorizador';
import { ArquivosMemoria } from '@/nucleo/armazenamento/arquivos';
import { ErroConflito, lerTabela } from '@/nucleo/dados/tabela';
import { RegistrosAuditoria } from '@/nucleo/estrutura/tabelas';
import { DivulgacaoImagens } from '../dados/tabelas';
import {
  iniciarEnvioDeImagem,
  lerDivulgacaoParaEdicao,
  lerDivulgacaoPublica,
  lerImagemPublica,
  PROCESSO_PADRAO,
  TITULO_PADRAO,
  vagasEmDestaque,
  moverImagem,
  registrarImagem,
  retirarImagem,
  salvarBeneficios,
  salvarDepoimentos,
  salvarDivulgacao,
  salvarNumeros,
} from '../aplicacao/divulgacao';
import { ErroTalentos } from '../dominio/regras';
import { ADMIN, AGORA, COORDENACAO, como, DIRETORIA, FUNCIONARIO, planilhasDeCargos, RH } from './apoio-gestao';

const o = { agora: AGORA };
const origem = 'https://inst.exemplo.local';

/** Sobe uma imagem de mentira pelo mesmo caminho do navegador (abrir envio, mandar, registrar). */
async function subir(arquivos: ArquivosMemoria, mime = 'image/png', tamanho = 10) {
  const dados = new Uint8Array(tamanho).fill(7);
  const { url } = await arquivos.iniciarEnvio({ nome: 'x', tipo: mime, tamanho, origem });
  const f = arquivos.receber(url.split('/').pop()!, dados);
  return f.id;
}

async function com() {
  const p = await planilhasDeCargos();
  return { p, rh: await como(p, RH), arquivos: new ArquivosMemoria() };
}

describe('quem edita a divulgação', () => {
  it('RH e Diretoria editam; os demais recebem "sem permissão"', async () => {
    const { p, arquivos } = await com();
    for (const email of [RH, DIRETORIA]) {
      const q = await como(p, email);
      await expect(lerDivulgacaoParaEdicao(p, q)).resolves.toBeTruthy();
    }
    for (const email of [ADMIN, FUNCIONARIO, COORDENACAO]) {
      const q = await como(p, email);
      await expect(lerDivulgacaoParaEdicao(p, q)).rejects.toBeInstanceOf(ErroPermissao);
      await expect(salvarDivulgacao(p, q, { versao: null, titulo: '', missao: 'x', processoSeletivo: '' }, o)).rejects.toBeInstanceOf(ErroPermissao);
      await expect(iniciarEnvioDeImagem(p, q, arquivos, { mime: 'image/png', tamanho: 5, origem })).rejects.toBeInstanceOf(ErroPermissao);
      await expect(registrarImagem(p, q, arquivos, { arquivoId: 'a', nomeOriginal: 'a', textoAlternativo: 'a' }, o)).rejects.toBeInstanceOf(ErroPermissao);
      await expect(retirarImagem(p, q, 'x', 1, o)).rejects.toBeInstanceOf(ErroPermissao);
      await expect(moverImagem(p, q, 'x', 1, 'subir', o)).rejects.toBeInstanceOf(ErroPermissao);
    }
  });
});

describe('texto da divulgação', () => {
  it('cria na primeira vez, altera depois e audita só as colunas', async () => {
    const { p, rh } = await com();
    await salvarDivulgacao(p, rh, { versao: null, titulo: 'Título de exemplo', missao: 'Missão <b>de</b> exemplo', processoSeletivo: '' }, o);
    let d = await lerDivulgacaoParaEdicao(p, rh);
    expect(d).toMatchObject({ versao: 1, titulo: 'Título de exemplo', missao: 'Missão <b>de</b> exemplo', processoSeletivo: '' });
    await salvarDivulgacao(p, rh, { versao: 1, titulo: 'Título de exemplo', missao: 'Outra missão', processoSeletivo: 'Etapas de exemplo' }, o);
    d = await lerDivulgacaoParaEdicao(p, rh);
    expect(d).toMatchObject({ versao: 2, missao: 'Outra missão' });
    const auditoria = (await lerTabela(p, RegistrosAuditoria)).todos().filter((a) => a.entidade === 'Divulgacao');
    expect(auditoria).toHaveLength(2);
    expect(JSON.stringify(auditoria)).not.toContain('Outra missão');
    expect(JSON.stringify(auditoria)).toContain('missao');
  });

  it('versão antiga dá conflito e não grava', async () => {
    const { p, rh } = await com();
    await salvarDivulgacao(p, rh, { versao: null, titulo: '', missao: 'A', processoSeletivo: '' }, o);
    await salvarDivulgacao(p, rh, { versao: 1, titulo: '', missao: 'B', processoSeletivo: '' }, o);
    await expect(salvarDivulgacao(p, rh, { versao: 1, titulo: '', missao: 'C', processoSeletivo: '' }, o)).rejects.toBeInstanceOf(ErroConflito);
    expect((await lerDivulgacaoParaEdicao(p, rh)).missao).toBe('B');
  });

  it('recusa texto acima de 1.500 caracteres', async () => {
    const { p, rh } = await com();
    await expect(salvarDivulgacao(p, rh, { versao: null, titulo: '', missao: 'x'.repeat(1501), processoSeletivo: '' }, o)).rejects.toBeInstanceOf(ErroTalentos);
    await expect(salvarDivulgacao(p, rh, { versao: null, titulo: '', missao: '', processoSeletivo: 'x'.repeat(1501) }, o)).rejects.toBeInstanceOf(ErroTalentos);
  });
});

describe('imagens do carrossel', () => {
  it('recusa tipo fora de JPEG/PNG/WebP e arquivo acima de 2 MB já ao abrir o envio', async () => {
    const { p, rh, arquivos } = await com();
    await expect(iniciarEnvioDeImagem(p, rh, arquivos, { mime: 'application/pdf', tamanho: 10, origem })).rejects.toThrow(/JPEG, PNG ou WebP/);
    await expect(iniciarEnvioDeImagem(p, rh, arquivos, { mime: 'image/png', tamanho: 2 * 1024 * 1024 + 1, origem })).rejects.toThrow(/2 MB/);
    await expect(iniciarEnvioDeImagem(p, rh, null, { mime: 'image/png', tamanho: 10, origem })).rejects.toThrow(/envio de arquivo/);
  });

  it('confere o tipo no servidor, sobre o arquivo guardado, ao registrar', async () => {
    const { p, rh, arquivos } = await com();
    const pdf = await subir(arquivos, 'application/pdf');
    await expect(registrarImagem(p, rh, arquivos, { arquivoId: pdf, nomeOriginal: 'a.png', textoAlternativo: 'Descrição' }, o)).rejects.toThrow(/JPEG, PNG ou WebP/);
    await expect(registrarImagem(p, rh, arquivos, { arquivoId: 'nao-existe', nomeOriginal: 'a.png', textoAlternativo: 'Descrição' }, o)).rejects.toThrow(/não chegou/);
  });

  it('exige texto alternativo', async () => {
    const { p, rh, arquivos } = await com();
    const id = await subir(arquivos);
    await expect(registrarImagem(p, rh, arquivos, { arquivoId: id, nomeOriginal: 'a.png', textoAlternativo: '   ' }, o)).rejects.toThrow(/texto alternativo/);
    await expect(registrarImagem(p, rh, arquivos, { arquivoId: id, nomeOriginal: 'a.png', textoAlternativo: 'x'.repeat(201) }, o)).rejects.toThrow(/200/);
  });

  it('aceita até 6 imagens e recusa a sétima', async () => {
    const { p, rh, arquivos } = await com();
    for (let n = 1; n <= 6; n++) {
      await registrarImagem(p, rh, arquivos, { arquivoId: await subir(arquivos), nomeOriginal: `${n}.png`, textoAlternativo: `Imagem ${n}` }, o);
    }
    const d = await lerDivulgacaoParaEdicao(p, rh);
    expect(d.imagens.map((i) => i.posicao)).toEqual([1, 2, 3, 4, 5, 6]);
    await expect(registrarImagem(p, rh, arquivos, { arquivoId: await subir(arquivos), nomeOriginal: '7.png', textoAlternativo: 'Sétima' }, o)).rejects.toThrow(/no máximo 6/);
    await expect(iniciarEnvioDeImagem(p, rh, arquivos, { mime: 'image/png', tamanho: 5, origem })).rejects.toThrow(/no máximo 6/);
  });

  it('o código do Drive nunca aparece na tela de edição', async () => {
    const { p, rh, arquivos } = await com();
    const arquivoId = await subir(arquivos);
    await registrarImagem(p, rh, arquivos, { arquivoId, nomeOriginal: 'a.png', textoAlternativo: 'Descrição' }, o);
    const d = await lerDivulgacaoParaEdicao(p, rh);
    expect(JSON.stringify(d)).not.toContain(arquivoId);
    expect(d.imagens[0].url).toBe(`/talentos-vagas/imagem/${d.imagens[0].id}`);
  });

  it('retirar libera a posição, não apaga a linha e audita só colunas', async () => {
    const { p, rh, arquivos } = await com();
    for (const n of [1, 2]) await registrarImagem(p, rh, arquivos, { arquivoId: await subir(arquivos), nomeOriginal: `${n}.png`, textoAlternativo: `Imagem ${n}` }, o);
    const [a] = (await lerDivulgacaoParaEdicao(p, rh)).imagens;
    await retirarImagem(p, rh, a.id, a.versao, o);
    expect((await lerDivulgacaoParaEdicao(p, rh)).imagens.map((i) => i.textoAlternativo)).toEqual(['Imagem 2']);
    expect((await lerTabela(p, DivulgacaoImagens)).todos()).toHaveLength(2);
    // A posição 1 voltou a estar livre.
    await registrarImagem(p, rh, arquivos, { arquivoId: await subir(arquivos), nomeOriginal: '3.png', textoAlternativo: 'Imagem 3' }, o);
    expect((await lerDivulgacaoParaEdicao(p, rh)).imagens.map((i) => i.posicao)).toEqual([1, 2]);
    const aud = (await lerTabela(p, RegistrosAuditoria)).todos().filter((x) => x.entidade === 'DivulgacaoImagens');
    expect(JSON.stringify(aud)).not.toContain('Imagem 1');
  });

  it('subir e descer trocam a ordem; nas pontas não muda nada', async () => {
    const { p, rh, arquivos } = await com();
    for (const n of [1, 2, 3]) await registrarImagem(p, rh, arquivos, { arquivoId: await subir(arquivos), nomeOriginal: `${n}.png`, textoAlternativo: `Imagem ${n}` }, o);
    const nomes = async () => (await lerDivulgacaoParaEdicao(p, rh)).imagens.map((i) => i.textoAlternativo);
    let l = (await lerDivulgacaoParaEdicao(p, rh)).imagens;
    await moverImagem(p, rh, l[2].id, l[2].versao, 'subir', o);
    expect(await nomes()).toEqual(['Imagem 1', 'Imagem 3', 'Imagem 2']);
    l = (await lerDivulgacaoParaEdicao(p, rh)).imagens;
    await moverImagem(p, rh, l[0].id, l[0].versao, 'subir', o);
    await moverImagem(p, rh, l[2].id, l[2].versao, 'descer', o);
    expect(await nomes()).toEqual(['Imagem 1', 'Imagem 3', 'Imagem 2']);
    l = (await lerDivulgacaoParaEdicao(p, rh)).imagens;
    await moverImagem(p, rh, l[0].id, l[0].versao, 'descer', o);
    expect(await nomes()).toEqual(['Imagem 3', 'Imagem 1', 'Imagem 2']);
  });

  it('trocar a ordem com seis imagens também funciona', async () => {
    const { p, rh, arquivos } = await com();
    for (let n = 1; n <= 6; n++) await registrarImagem(p, rh, arquivos, { arquivoId: await subir(arquivos), nomeOriginal: `${n}.png`, textoAlternativo: `Imagem ${n}` }, o);
    const l = (await lerDivulgacaoParaEdicao(p, rh)).imagens;
    await moverImagem(p, rh, l[5].id, l[5].versao, 'subir', o);
    expect((await lerDivulgacaoParaEdicao(p, rh)).imagens.map((i) => i.textoAlternativo).slice(4)).toEqual(['Imagem 6', 'Imagem 5']);
  });
});

describe('rota pública da imagem (ADR-051)', () => {
  it('entrega a imagem ativa com o tipo certo, sem sessão', async () => {
    const { p, rh, arquivos } = await com();
    await registrarImagem(p, rh, arquivos, { arquivoId: await subir(arquivos, 'image/webp', 12), nomeOriginal: 'a.webp', textoAlternativo: 'Descrição' }, o);
    const [i] = (await lerDivulgacaoParaEdicao(p, rh)).imagens;
    const r = await lerImagemPublica(p, arquivos, i.id);
    expect(r?.tipo).toBe('image/webp');
    expect(r?.dados).toHaveLength(12);
  });

  it('id inexistente, malformado, retirado ou sem armazenamento: "não encontrada"', async () => {
    const { p, rh, arquivos } = await com();
    await registrarImagem(p, rh, arquivos, { arquivoId: await subir(arquivos), nomeOriginal: 'a.png', textoAlternativo: 'Descrição' }, o);
    const [i] = (await lerDivulgacaoParaEdicao(p, rh)).imagens;
    expect(await lerImagemPublica(p, arquivos, 'nao-existe')).toBeNull();
    expect(await lerImagemPublica(p, arquivos, '../../etc')).toBeNull();
    expect(await lerImagemPublica(p, null, i.id)).toBeNull();
    await retirarImagem(p, rh, i.id, i.versao, o);
    expect(await lerImagemPublica(p, arquivos, i.id)).toBeNull();
  });

  it('não entrega arquivo de currículo nem de outra tabela: só id de imagem do carrossel', async () => {
    const { p, arquivos } = await com();
    const outro = await subir(arquivos, 'application/pdf');
    expect(await lerImagemPublica(p, arquivos, outro)).toBeNull();
  });

  it('isolamento entre instituições (ADR-012): o id de uma não abre imagem na outra', async () => {
    const a = await com();
    const b = await com();
    await registrarImagem(a.p, a.rh, a.arquivos, { arquivoId: await subir(a.arquivos), nomeOriginal: 'a.png', textoAlternativo: 'Descrição' }, o);
    const [i] = (await lerDivulgacaoParaEdicao(a.p, a.rh)).imagens;
    expect(await lerImagemPublica(b.p, b.arquivos, i.id)).toBeNull();
    expect(await lerImagemPublica(b.p, a.arquivos, i.id)).toBeNull();
  });
});

describe('página pública da divulgação', () => {
  it('sem cadastro, usa o título e o processo padrão e some missão e carrossel', async () => {
    const { p } = await com();
    const d = await lerDivulgacaoPublica(p);
    expect(d).toMatchObject({ titulo: TITULO_PADRAO, missao: null, processoSeletivo: PROCESSO_PADRAO, imagens: [] });
  });

  it('mostra o texto cadastrado e só as imagens ativas, em ordem, sem o código do Drive', async () => {
    const { p, rh, arquivos } = await com();
    await salvarDivulgacao(p, rh, { versao: null, titulo: 'Título de exemplo', missao: 'Missão de exemplo', processoSeletivo: 'Etapas de exemplo' }, o);
    const a = await registrarImagem(p, rh, arquivos, { arquivoId: await subir(arquivos), nomeOriginal: 'a.png', textoAlternativo: 'Primeira' }, o);
    await registrarImagem(p, rh, arquivos, { arquivoId: await subir(arquivos), nomeOriginal: 'b.png', textoAlternativo: 'Segunda' }, o);
    const antes = await lerDivulgacaoParaEdicao(p, rh);
    await retirarImagem(p, rh, a.id, antes.imagens[0].versao, o);
    const d = await lerDivulgacaoPublica(p);
    expect(d).toMatchObject({ titulo: 'Título de exemplo', missao: 'Missão de exemplo', processoSeletivo: 'Etapas de exemplo' });
    expect(d.imagens.map((i) => i.textoAlternativo)).toEqual(['Segunda']);
    expect(JSON.stringify(d)).not.toContain('arquivo_id');
  });

  it('prévia de vagas: sem vaga aberta, a lista é vazia', async () => {
    const { p } = await com();
    expect(await vagasEmDestaque(p)).toEqual([]);
  });
});

describe('conteúdo da página pública (#438)', () => {
  const dep = (n: number, extra: Partial<{ consentimento: boolean }> = {}) => ({ nome: `Pessoa ${n}`, cargo: `Cargo ${n}`, texto: `Texto ${n}`, consentimento: true, ...extra });

  it('só quem tem a permissão grava', async () => {
    const { p } = await com();
    for (const email of [COORDENACAO, FUNCIONARIO, ADMIN]) {
      const q = await como(p, email);
      await expect(salvarDepoimentos(p, q, { versao: null, itens: [dep(1)] }, o)).rejects.toBeInstanceOf(ErroPermissao);
      await expect(salvarNumeros(p, q, { versao: null, itens: [{ valor: '1', legenda: 'x' }] }, o)).rejects.toBeInstanceOf(ErroPermissao);
      await expect(salvarBeneficios(p, q, { versao: null, itens: [{ texto: 'x' }] }, o)).rejects.toBeInstanceOf(ErroPermissao);
    }
    const dir = await como(p, DIRETORIA);
    await expect(salvarNumeros(p, dir, { versao: null, itens: [{ valor: '1', legenda: 'x' }] }, o)).resolves.toBeUndefined();
  });

  it('grava as três listas, descarta grupo em branco e a leitura pública não traz o consentimento', async () => {
    const { p, rh } = await com();
    await salvarDepoimentos(p, rh, { versao: null, itens: [dep(1), { nome: '', cargo: '', texto: '', consentimento: true }, dep(2)] }, o);
    await salvarNumeros(p, rh, { versao: 1, itens: [{ valor: '+500', legenda: 'famílias atendidas' }, { valor: '', legenda: '' }] }, o);
    await salvarBeneficios(p, rh, { versao: 2, itens: [{ texto: 'Vale-refeição' }, { texto: '  ' }] }, o);
    const d = await lerDivulgacaoParaEdicao(p, rh, o);
    expect(d.depoimentos.map((x) => x.nome)).toEqual(['Pessoa 1', 'Pessoa 2']);
    expect(d.depoimentos[0]).toMatchObject({ confirmadoPor: RH, antigo: false });
    expect(d.numeros).toEqual([{ valor: '+500', legenda: 'famílias atendidas' }]);
    expect(d.beneficios).toEqual([{ texto: 'Vale-refeição' }]);
    const pub = await lerDivulgacaoPublica(p);
    expect(pub.depoimentos).toEqual([
      { nome: 'Pessoa 1', cargo: 'Cargo 1', texto: 'Texto 1' },
      { nome: 'Pessoa 2', cargo: 'Cargo 2', texto: 'Texto 2' },
    ]);
    expect(JSON.stringify(pub)).not.toContain('consentimento');
    expect(pub.numeros).toHaveLength(1);
    expect(pub.beneficios).toEqual(['Vale-refeição']);
  });

  it('esvaziar uma seção a retira da página pública', async () => {
    const { p, rh } = await com();
    await salvarBeneficios(p, rh, { versao: null, itens: [{ texto: 'A' }] }, o);
    await salvarBeneficios(p, rh, { versao: 1, itens: [{ texto: '' }] }, o);
    expect((await lerDivulgacaoPublica(p)).beneficios).toEqual([]);
  });

  it('recusa além do limite, item pela metade e texto longo demais', async () => {
    const { p, rh } = await com();
    await expect(salvarDepoimentos(p, rh, { versao: null, itens: [dep(1), dep(2), dep(3), dep(4)] }, o)).rejects.toThrow(/no máximo 3/);
    await expect(salvarNumeros(p, rh, { versao: null, itens: Array.from({ length: 5 }, (_, i) => ({ valor: `${i + 1}`, legenda: 'x' })) }, o)).rejects.toThrow(/no máximo 4/);
    await expect(salvarBeneficios(p, rh, { versao: null, itens: Array.from({ length: 7 }, (_, i) => ({ texto: `b${i}` })) }, o)).rejects.toThrow(/no máximo 6/);
    await expect(salvarDepoimentos(p, rh, { versao: null, itens: [{ ...dep(1), cargo: '' }] }, o)).rejects.toThrow(/Depoimento 1/);
    await expect(salvarNumeros(p, rh, { versao: null, itens: [{ valor: '10', legenda: '' }] }, o)).rejects.toThrow(/Número 1/);
    await expect(salvarDepoimentos(p, rh, { versao: null, itens: [{ ...dep(1), texto: 'x'.repeat(401) }] }, o)).rejects.toBeInstanceOf(ErroTalentos);
    await expect(salvarNumeros(p, rh, { versao: null, itens: [{ valor: 'x'.repeat(21), legenda: 'y' }] }, o)).rejects.toBeInstanceOf(ErroTalentos);
    await expect(salvarBeneficios(p, rh, { versao: null, itens: [{ texto: 'x'.repeat(121) }] }, o)).rejects.toBeInstanceOf(ErroTalentos);
  });

  it('texto simples: quebras de linha viram espaço e HTML não é interpretado nem alterado', async () => {
    const { p, rh } = await com();
    await salvarBeneficios(p, rh, { versao: null, itens: [{ texto: 'Plano\n  de <b>saúde</b>' }] }, o);
    expect((await lerDivulgacaoPublica(p)).beneficios).toEqual(['Plano de <b>saúde</b>']);
  });

  it('depoimento sem a marcação de consentimento não é gravado; o que não mudou mantém o anterior', async () => {
    const { p, rh } = await com();
    await expect(salvarDepoimentos(p, rh, { versao: null, itens: [dep(1, { consentimento: false })] }, o)).rejects.toThrow(/concordou/);
    expect((await lerDivulgacaoParaEdicao(p, rh)).depoimentos).toEqual([]);
    await salvarDepoimentos(p, rh, { versao: null, itens: [dep(1)] }, o);
    const depois = new Date('2026-12-20T10:00:00Z');
    // Sem mudar o texto e sem marcar: mantém data e pessoa anteriores.
    await salvarDepoimentos(p, rh, { versao: 1, itens: [dep(1, { consentimento: false })] }, { agora: depois });
    expect((await lerDivulgacaoParaEdicao(p, rh, o)).depoimentos[0].confirmadoEm).toBe(AGORA.toISOString());
    // Alterar o texto sem marcar de novo é recusado.
    await expect(salvarDepoimentos(p, rh, { versao: 1, itens: [{ ...dep(1, { consentimento: false }), texto: 'Outro' }] }, { agora: depois })).rejects.toThrow(/concordou/);
    // Marcar de novo, mesmo sem mudar o texto, renova data e pessoa.
    const dir = await como(p, DIRETORIA);
    await salvarDepoimentos(p, dir, { versao: 2, itens: [dep(1)] }, { agora: depois });
    expect((await lerDivulgacaoParaEdicao(p, rh, o)).depoimentos[0]).toMatchObject({ confirmadoEm: depois.toISOString(), confirmadoPor: DIRETORIA });
  });

  it('avisa na edição só quando a confirmação passa de 6 meses (data fixa)', async () => {
    const { p, rh } = await com();
    await salvarDepoimentos(p, rh, { versao: null, itens: [dep(1)] }, { agora: new Date('2026-06-10T12:00:00Z') });
    const ler = async (agora: string) => (await lerDivulgacaoParaEdicao(p, rh, { agora: new Date(agora) })).depoimentos[0].antigo;
    expect(await ler('2026-12-09T12:00:00Z')).toBe(false);
    expect(await ler('2026-12-10T12:00:00Z')).toBe(false);
    expect(await ler('2026-12-11T12:00:00Z')).toBe(true);
  });

  it('versão antiga dá conflito; auditoria guarda só o nome da coluna', async () => {
    const { p, rh } = await com();
    await salvarNumeros(p, rh, { versao: null, itens: [{ valor: '12345', legenda: 'segredo-de-teste' }] }, o);
    await salvarBeneficios(p, rh, { versao: 1, itens: [{ texto: 'A' }] }, o);
    await expect(salvarBeneficios(p, rh, { versao: 1, itens: [{ texto: 'B' }] }, o)).rejects.toBeInstanceOf(ErroConflito);
    const a = JSON.stringify((await lerTabela(p, RegistrosAuditoria)).todos().filter((x) => x.entidade === 'Divulgacao'));
    expect(a).toContain('numeros');
    expect(a).not.toContain('segredo-de-teste');
  });
});
