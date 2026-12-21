/**
 * Rede R4 (ADR-018): pasta única por instituição. O Elo cria a própria pasta de
 * anexos, sem duplicar, sem apagar e sem sair da pasta da instituição.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ErroPermissao } from '@/nucleo/acesso/autorizador';
import { bancoDaInstituicaoDeTeste, redeDeTeste } from '../apoio/rede-teste';
import { idDaPasta, PastasMemoria } from '@/nucleo/armazenamento/pastas';
import { lerTabela, type Dados } from '@/nucleo/dados/tabela';
import { RegistrosAuditoria } from '@/nucleo/estrutura/tabelas';
import {
  autorizadorDaRede,
  conferirInstituicao,
  garantirPastaDeAnexos,
  instituicoesCadastradas,
  painelDaRede,
  prepararEstruturaDaInstituicao,
  salvarInstituicao,
  type DadosInstituicao,
} from '@/nucleo/rede/rede';
import { ESTRUTURA_DOS_MODULOS } from '@/plataforma/registro-modulos';

const PASTA_A = 'pastaAAAAAAAAAAAAAAAAAAAA';
const PASTA_B = 'pastaBBBBBBBBBBBBBBBBBBBB';

let rede: Dados;
let pastas: PastasMemoria;
const operadora = () => autorizadorDaRede(rede, 'rede@operadora.org', ['rede@operadora.org']);

const dados = (codigo: string, extra: Partial<DadosInstituicao> = {}): DadosInstituicao => ({
  codigo,
  nome: `Apae ${codigo}`,
  dominio: `${codigo}.org.br`,
  administradoresIniciais: [],
  unidades: [{ codigo: 'sede', nome: 'Sede' }],
  pasta: `https://drive.google.com/drive/folders/${PASTA_A}?usp=sharing`,
  ...extra,
});

async function cadastrar(codigo = 'franca', extra: Partial<DadosInstituicao> = {}) {
  const op = await operadora();
  await salvarInstituicao(rede, op, dados(codigo, extra));
  const linha = (await painelDaRede(rede, op)).instituicoes.find((i) => i.codigo === codigo)!;
  return { op, linha };
}

beforeEach(async () => {
  rede = await redeDeTeste();
  pastas = new PastasMemoria(() => undefined);
  pastas.adicionarPasta(PASTA_A);
  pastas.adicionarPasta(PASTA_B);
});

describe('link da pasta', () => {
  it('aceita o link do Drive ou o ID, e recusa o que não parece pasta', () => {
    expect(idDaPasta(`https://drive.google.com/drive/folders/${PASTA_A}?usp=sharing`)).toBe(PASTA_A);
    expect(idDaPasta(`https://drive.google.com/drive/u/1/folders/${PASTA_A}`)).toBe(PASTA_A);
    expect(idDaPasta(PASTA_A)).toBe(PASTA_A);
    expect(idDaPasta('isto não é link')).toBeNull();
  });

  it('o cadastro guarda só o ID da pasta e recusa pasta repetida ou inválida', async () => {
    const { op, linha } = await cadastrar('franca');
    expect(linha.pasta).toBe(PASTA_A);
    expect(linha.planilhas).toEqual({});
    await expect(salvarInstituicao(rede, op, dados('batatais', { dominio: 'bt.org.br' }))).rejects.toThrow(/pasta já é de outra/);
    await expect(salvarInstituicao(rede, op, dados('outra', { pasta: 'lixo', dominio: 'o.org.br' }))).rejects.toThrow(/link da pasta/);
  });

  it('alterar o cadastro mantém o ID da pasta de anexos já gravado', async () => {
    const { op, linha } = await cadastrar('antiga');
    await garantirPastaDeAnexos(rede, op, pastas, linha, linha);
    const atual = (await painelDaRede(rede, op)).instituicoes[0];
    const anexos = atual.planilhas.anexos;
    expect(anexos).toBeTruthy();
    await salvarInstituicao(rede, op, dados('antiga'), { id: atual.id, versao: atual.versao });
    const [i] = await instituicoesCadastradas(rede);
    expect([i.pasta, i.planilhas.anexos]).toEqual([PASTA_A, anexos]);
  });
});

describe('criar a pasta de anexos', () => {
  it('cria a pasta de anexos dentro da pasta da instituição, grava o ID e audita sem valores', async () => {
    const { op, linha } = await cadastrar();
    const r = await garantirPastaDeAnexos(rede, op, pastas, linha, linha);
    expect(r.criadas.map((x) => x.chave)).toEqual(['anexos']);
    expect(r.jaExistiam).toEqual([]);
    expect(r.criadas[0].tipo).toBe('pasta');
    for (const [, item] of pastas.itens) expect(item.pasta).toBe(PASTA_A);
    expect([...pastas.itens.values()].some((i) => i.nome === 'Elo · Apae franca · Pasta de anexos')).toBe(true);
    const [i] = await instituicoesCadastradas(rede);
    expect(i.planilhas.anexos).toBe(r.criadas[0].id);
    // Auditoria: colunas e chaves, nunca IDs.
    const auditoria = (await lerTabela(rede, RegistrosAuditoria)).todos();
    const texto = JSON.stringify(auditoria);
    expect(auditoria.some((a) => a.acao === 'estrutura')).toBe(true);
    expect(texto).toContain('\\"colunas\\":[\\"planilhas\\"]');
    expect(texto).not.toContain(r.criadas[0].id);
  });

  it('rodar duas vezes não cria pasta duplicada', async () => {
    const { op, linha } = await cadastrar();
    await garantirPastaDeAnexos(rede, op, pastas, linha, linha);
    const total = pastas.itens.size;
    const nova = (await painelDaRede(rede, op)).instituicoes[0];
    const r2 = await garantirPastaDeAnexos(rede, op, pastas, nova, nova);
    expect(pastas.itens.size).toBe(total);
    expect(r2.criadas).toEqual([]);
    expect(r2.jaExistiam).toHaveLength(1);
  });

  it('acha pela marca, mesmo renomeada, quando o cadastro perdeu o ID', async () => {
    const { op, linha } = await cadastrar();
    pastas.adicionarItem('renomeada-anexos-xxxxxxxxx', { pasta: PASTA_A, nome: 'Fotos da equipe', marca: 'franca/anexos' });
    const r = await garantirPastaDeAnexos(rede, op, pastas, linha, linha);
    expect(r.jaExistiam.find((x) => x.chave === 'anexos')?.id).toBe('renomeada-anexos-xxxxxxxxx');
    expect(r.criadas).toEqual([]);
  });

  it('nunca usa item marcado de outra instituição nem de outra pasta', async () => {
    const { op, linha } = await cadastrar();
    pastas.adicionarItem('de-outra-pasta-xxxxxxxxxx', { pasta: PASTA_B, marca: 'franca/anexos' });
    pastas.adicionarItem('de-outra-inst-xxxxxxxxxxx', { pasta: PASTA_A, marca: 'batatais/anexos' });
    const r = await garantirPastaDeAnexos(rede, op, pastas, linha, linha);
    expect(r.criadas.map((x) => x.chave)).toEqual(['anexos']);
    expect(r.criadas.every((x) => x.id !== 'de-outra-pasta-xxxxxxxxxx' && x.id !== 'de-outra-inst-xxxxxxxxxxx')).toBe(true);
  });

  it('pasta de anexos na lixeira não é substituída: o Elo avisa e não cria outra', async () => {
    const { op, linha } = await cadastrar();
    const r1 = await garantirPastaDeAnexos(rede, op, pastas, linha, linha);
    pastas.itens.get(r1.criadas[0].id)!.lixeira = true;
    const nova = (await painelDaRede(rede, op)).instituicoes[0];
    const antes = pastas.itens.size;
    const r2 = await garantirPastaDeAnexos(rede, op, pastas, nova, nova);
    expect(r2.falhas[0]?.motivo).toMatch(/lixeira/);
    expect(r2.criadas).toEqual([]);
    expect(pastas.itens.size).toBe(antes);
  });

  it('pasta inexistente, fora de Drive compartilhado ou sem permissão: nada é criado e o motivo aparece', async () => {
    const { op, linha } = await cadastrar();
    pastas.adicionarPasta(PASTA_A, 'Pasta', 'A conta de serviço não pode criar arquivos na pasta: dê a ela o papel de Gerente de conteúdo.');
    await expect(garantirPastaDeAnexos(rede, op, pastas, linha, linha)).rejects.toThrow(/Gerente de conteúdo/);
    expect(pastas.itens.size).toBe(0);
    const sem = { ...linha, pasta: 'naoexisteeeeeeeeeeeeeeee' };
    await expect(garantirPastaDeAnexos(rede, op, pastas, sem, linha)).rejects.toThrow(/não foi encontrada/);
    expect(pastas.itens.size).toBe(0);
  });

  it('só a Administração da rede cria a pasta de anexos', async () => {
    const { linha } = await cadastrar();
    const estranho = await autorizadorDaRede(rede, 'x@y.org', []);
    await expect(garantirPastaDeAnexos(rede, estranho, pastas, linha, linha)).rejects.toBeInstanceOf(ErroPermissao);
    expect(pastas.itens.size).toBe(0);
  });
});

describe('conferir e aplicar a atualização com pasta', () => {
  it('antes: pasta de anexos "será criada"; depois: criada e configuração em dia; pasta na lixeira é apontada', async () => {
    const { op, linha } = await cadastrar();
    const banco = await bancoDaInstituicaoDeTeste();
    let c = await conferirInstituicao(op, banco, linha, ESTRUTURA_DOS_MODULOS, pastas);
    expect(c.pasta?.ok).toBe(true);
    expect(c.anexos?.situacao).toBe('sera_criada');
    expect(c.estrutura).toBe('desatualizada');

    const g = await garantirPastaDeAnexos(rede, op, pastas, linha, linha);
    await prepararEstruturaDaInstituicao(rede, op, banco, g.inst, ESTRUTURA_DOS_MODULOS, linha.id);
    c = await conferirInstituicao(op, banco, g.inst, ESTRUTURA_DOS_MODULOS, pastas);
    expect(c.anexos).toMatchObject({ ok: true, situacao: 'criada' });
    expect(c.estrutura).toBe('em_dia');

    pastas.itens.get(g.inst.planilhas.anexos)!.lixeira = true;
    c = await conferirInstituicao(op, banco, g.inst, ESTRUTURA_DOS_MODULOS, pastas);
    expect(c.anexos).toMatchObject({ ok: false, situacao: 'lixeira' });
  });

  it('pasta sem permissão aparece na conferência, sem gravar nada', async () => {
    const { op, linha } = await cadastrar();
    pastas.adicionarPasta(PASTA_A, 'Pasta', 'A pasta precisa ficar num Drive compartilhado.');
    const c = await conferirInstituicao(op, null, linha, ESTRUTURA_DOS_MODULOS, pastas);
    expect(c.pasta).toEqual({ ok: false, mensagem: 'A pasta precisa ficar num Drive compartilhado.' });
    expect(pastas.itens.size).toBe(0);
  });
});

describe('Google Drive (pastas)', () => {
  it('cria dentro da pasta com a marca, procura só nela e nunca apaga nem move', async () => {
    const { PastasGoogleDrive } = await import('@/nucleo/armazenamento/pastas');
    const chamadas: { url: string; metodo: string; corpo?: string }[] = [];
    const resposta = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status });
    const buscar = (async (url: string, init?: RequestInit) => {
      chamadas.push({ url, metodo: init?.method ?? 'GET', corpo: init?.body as string | undefined });
      if (url.includes('?q=') || url.includes('&q=') || url.includes('q=')) return resposta({ files: [] });
      return resposta({ id: 'novo-id-0123456789' });
    }) as unknown as typeof fetch;
    const drive = new PastasGoogleDrive(async () => 't', buscar);
    expect(await drive.procurar(PASTA_A, 'franca/nucleo')).toBeNull();
    const id = await drive.criar(PASTA_A, { nome: 'Elo · X · Núcleo', tipo: 'planilha', marca: 'franca/nucleo' });
    expect(id).toBe('novo-id-0123456789');
    const criar = chamadas.find((c) => c.metodo === 'POST')!;
    expect(JSON.parse(criar.corpo!)).toMatchObject({ parents: [PASTA_A], mimeType: 'application/vnd.google-apps.spreadsheet', appProperties: { elo_item: 'franca/nucleo' } });
    expect(decodeURIComponent(chamadas[0].url.replace(/\+/g, ' '))).toContain(`'${PASTA_A}' in parents and trashed = false`);
    expect(chamadas.some((c) => c.metodo === 'DELETE')).toBe(false);
  });
});

describe('instituição sem Google Workspace (ADR-053)', () => {
  const minimo = (codigo: string): DadosInstituicao => ({ codigo, nome: `Instituição ${codigo}`, dominio: '', entradaPorDominio: false, administradoresIniciais: ['adm@exemplo.com'], unidades: [] });

  it('cadastra só com código, nome e administrador, sem pasta, domínio nem e-mail de envio', async () => {
    const op = await operadora();
    await salvarInstituicao(rede, op, minimo('pequena'));
    const linha = (await painelDaRede(rede, op)).instituicoes.find((i) => i.codigo === 'pequena')!;
    expect(linha.pasta).toBeUndefined();
    expect(linha.remetenteEmail).toBeUndefined();
  });

  it('só a Administração da rede cadastra', async () => {
    const ninguem = await autorizadorDaRede(rede, 'outra@pessoa.org', ['rede@operadora.org']);
    await expect(salvarInstituicao(rede, ninguem, minimo('x1'))).rejects.toThrow(ErroPermissao);
  });

  it('com pasta informada, pasta repetida continua recusada', async () => {
    await cadastrar('franca');
    const op = await operadora();
    await expect(salvarInstituicao(rede, op, { ...minimo('outra'), pasta: PASTA_A })).rejects.toThrow(/pasta já é de outra/);
  });

  it('recusa tirar a pasta de quem já tem anexos', async () => {
    const { op, linha } = await cadastrar('franca');
    await garantirPastaDeAnexos(rede, op, pastas, (await instituicoesCadastradas(rede, op)).find((i) => i.codigo === 'franca')!, { id: linha.id, versao: linha.versao });
    const atual = (await painelDaRede(rede, op)).instituicoes.find((i) => i.codigo === 'franca')!;
    await expect(salvarInstituicao(rede, op, dados('franca', { pasta: '' }), { id: atual.id, versao: atual.versao })).rejects.toThrow(/já tem anexos guardados/);
  });

  it('permite tirar a pasta de quem nunca teve anexos', async () => {
    const { op, linha } = await cadastrar('franca');
    await salvarInstituicao(rede, op, dados('franca', { pasta: '' }), { id: linha.id, versao: linha.versao });
  });

  it('Aplicar atualização sem pasta não falha e não cria nada', async () => {
    const op = await operadora();
    await salvarInstituicao(rede, op, minimo('pequena'));
    const inst = (await instituicoesCadastradas(rede, op)).find((i) => i.codigo === 'pequena')!;
    const linha = (await painelDaRede(rede, op)).instituicoes.find((i) => i.codigo === 'pequena')!;
    const r = await garantirPastaDeAnexos(rede, op, pastas, inst, { id: linha.id, versao: linha.versao });
    expect(r.criadas).toEqual([]);
    expect(r.falhas).toEqual([]);
  });

  it('a conferência sem pasta não é erro e explica o que falta', async () => {
    const op = await operadora();
    await salvarInstituicao(rede, op, minimo('pequena'));
    const inst = (await instituicoesCadastradas(rede, op)).find((i) => i.codigo === 'pequena')!;
    const c = await conferirInstituicao(op, null, inst, ESTRUTURA_DOS_MODULOS, pastas);
    expect(c.pasta?.ok).toBe(true);
    expect(c.pasta?.mensagem).toMatch(/Sem pasta no Drive/);
  });
});
