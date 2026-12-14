/**
 * Importação de pessoas em lote (#350, ADR-047). Dados fictícios; os CPFs só são válidos no cálculo.
 */
import ExcelJS from 'exceljs';
import { beforeEach, describe, expect, it } from 'vitest';
import { Autorizador, ErroPermissao } from '@/nucleo/acesso/autorizador';
import { ErroValidacao } from '@/nucleo/acesso/gestao';
import { inserir, lerTabela, lerTabelas, type Planilhas } from '@/nucleo/armazenamento/tabela';
import { lerXlsx } from '@/nucleo/importacao/leitura-xlsx';
import { mapeamentoSugerido, sugerirColunas } from '@/nucleo/importacao/planilha';
import { Atribuicoes, Papeis, PerfilPermissoes, Pessoas, RegistrosAuditoria, Servicos, Usuarios, VinculosServico } from '@/nucleo/estrutura/tabelas';
import { cadastrarPessoa } from '@/nucleo/pessoas/gravacao';
import { analisarPessoas, CAMPOS_PESSOA, descreverArquivoDePessoas, importarPessoas, MAXIMO_PESSOAS, type MapeamentoPessoas } from '@/nucleo/pessoas/importacao';
import { planilhasDeTeste } from '../apoio/planilhas-teste';

let p: Planilhas;
const sistema = { email: 'sistema' };
const AGORA = new Date('2026-11-20T12:00:00Z');
const CPF_A = '529.982.247-25';
const CPF_B = '111.444.777-35';
const CPF_C = '390.533.447-05';

async function usuario(email: string, perfil: string, escopo_tipo: 'global' | 'servico' = 'global', escopo: string | null = null) {
  const pessoa = await inserir(p, Pessoas, { nome: `Conta ${email}` }, sistema);
  await inserir(p, Usuarios, { email, pessoa_id: pessoa.id }, sistema);
  await inserir(p, Atribuicoes, { usuario_email: email, perfil, escopo_tipo, escopo, inicio: null, fim: null }, sistema);
}
async function como(email: string) {
  const [usuarios, atribuicoes, perfilPermissoes, servicos] = await lerTabelas(p, [Usuarios, Atribuicoes, PerfilPermissoes, Servicos] as const);
  return new Autorizador(email, { usuarios: usuarios.ativos(), atribuicoes: atribuicoes.ativos(), perfilPermissoes: perfilPermissoes.ativos(), servicos: servicos.todos() }, { hoje: '2026-11-20' });
}

type Celula = string | number | Date | null;
async function xlsx(linhas: Celula[][], nomeAba = 'Pessoas'): Promise<ArrayBuffer> {
  const livro = new ExcelJS.Workbook();
  const aba = livro.addWorksheet(nomeAba);
  linhas.forEach((l) => aba.addRow(l));
  return (await livro.xlsx.writeBuffer()) as ArrayBuffer;
}
const CABECALHO = ['Nome', 'CPF', 'Celular', 'Município', 'Nascimento'];
async function abasDe(linhas: Celula[][]) {
  return lerXlsx(await xlsx(linhas));
}
const mapa = async (linhas: Celula[][]): Promise<MapeamentoPessoas> => mapeamentoSugerido(await abasDe(linhas), CAMPOS_PESSOA)!;
async function analisar(linhas: Celula[][], email = 'diretora@teste.org') {
  const abas = await abasDe(linhas);
  return analisarPessoas(p, await como(email), abas, mapeamentoSugerido(abas, CAMPOS_PESSOA)!, AGORA);
}
const total = async () => (await lerTabela(p, Pessoas)).todos().length;

beforeEach(async () => {
  p = await planilhasDeTeste();
  await inserir(p, Servicos, { codigo: 'ur', nome: 'Unidade Referenciada', unidade: 'sede', area: 'assistencia_social' }, sistema);
  await usuario('diretora@teste.org', 'diretoria');
  await usuario('coord.ur@teste.org', 'coordenacao_servico', 'servico', 'ur');
  await usuario('tecnico@teste.org', 'tecnico_avaliador', 'servico', 'ur');
  await usuario('leitura@teste.org', 'leitura');
  await usuario('admin@teste.org', 'administrador_plataforma');
});

describe('motor de planilha do Núcleo', () => {
  it('sugere as colunas pelos títulos, sem acento nem maiúscula, e uma coluna não vale para dois campos', () => {
    const r = sugerirColunas(['NOME COMPLETO', 'Município', 'CEP', 'Contato', 'Celular'], CAMPOS_PESSOA);
    expect(r).toMatchObject({ nome: 0, cidade: 1, cep: 2, telefone: 3 });
    expect(Object.values(r)).toHaveLength(new Set(Object.values(r)).size);
  });

  it('escolhe a aba com mais títulos reconhecidos e acha o cabeçalho entre as primeiras linhas', async () => {
    const livro = new ExcelJS.Workbook();
    livro.addWorksheet('Capa').addRow(['Lista fictícia']);
    const aba = livro.addWorksheet('Dados');
    aba.addRow(['Relatório']);
    aba.addRow(['Nome', 'CPF', 'Bairro']);
    aba.addRow(['Ana Souza', '', 'Centro']);
    const abas = await lerXlsx((await livro.xlsx.writeBuffer()) as ArrayBuffer);
    expect(mapeamentoSugerido(abas, CAMPOS_PESSOA)).toEqual({ aba: 'Dados', cabecalho: 2, colunas: { nome: 0, cpf: 1, bairro: 2 } });
  });

  it('arquivo que não é .xlsx é recusado com mensagem simples', async () => {
    await expect(lerXlsx(new TextEncoder().encode('texto').buffer as ArrayBuffer)).rejects.toThrow(/\.xlsx/);
  });
});

describe('quem pode importar', () => {
  it('Diretoria e Coordenação analisam e importam; os demais são recusados', async () => {
    const abas = await abasDe([CABECALHO, ['Ana Souza', CPF_A, '', '', '']]);
    const m = mapeamentoSugerido(abas, CAMPOS_PESSOA)!;
    for (const e of ['diretora@teste.org', 'coord.ur@teste.org']) {
      await expect(analisarPessoas(p, await como(e), abas, m, AGORA)).resolves.toBeTruthy();
    }
    for (const e of ['tecnico@teste.org', 'leitura@teste.org', 'admin@teste.org']) {
      await expect(analisarPessoas(p, await como(e), abas, m, AGORA)).rejects.toThrow(ErroPermissao);
      await expect(importarPessoas(p, await como(e), { linhas: [], outraPessoa: [] }, AGORA)).rejects.toThrow(ErroPermissao);
      expect(() => descreverArquivoDePessoas(Object.assign(new Autorizador(e, { usuarios: [], atribuicoes: [], perfilPermissoes: [], servicos: [] }, { hoje: '2026-11-20' }), {}), abas)).toThrow(ErroPermissao);
    }
  });
});

describe('analisar (não grava)', () => {
  it('classifica entra, já no cadastro, repetida, mesma pessoa e problema, sem gravar nada', async () => {
    await cadastrarPessoa(p, await como('diretora@teste.org'), { nome: 'Pessoa Antiga', cpf: CPF_A }, AGORA);
    await cadastrarPessoa(p, await como('diretora@teste.org'), { nome: 'José Alves', dataNascimento: '2010-05-05' }, AGORA);
    const antes = await total();
    const a = await analisar([
      CABECALHO,
      ['Ana Souza', CPF_B, '(16) 99999-0000', 'Cidade Modelo', '02/03/2015'],
      ['Outro Nome', CPF_A, '', '', ''],
      ['Ana Souza Repetida', CPF_B, '', '', ''],
      ['Jose Alves', '', '', '', '2010-05-05'],
      ['Beto Lima', '123', '', '', ''],
    ]);
    expect(a.linhas.map((l) => l.situacao)).toEqual(['entra', 'ja_cadastrada', 'repetida', 'mesma_pessoa', 'problema']);
    expect(a.resumo).toEqual({ entram: 1, jaCadastradas: 2, mesmaPessoa: 1, problemas: 1 });
    expect(a.linhas[4].oQueFazer).toMatch(/^CPF: CPF inválido/);
    expect(a.linhas[0].cpf).toBe('***.982.247-**'.replace('982.247', '444.777'));
    expect(a.linhas.map((l) => l.linha)).toEqual([2, 3, 4, 5, 6]);
    expect(await total()).toBe(antes);
  });

  it('o relatório nunca revela quem é a pessoa que já existe', async () => {
    await cadastrarPessoa(p, await como('diretora@teste.org'), { nome: 'Fulana Secreta', cpf: CPF_A }, AGORA);
    const a = await analisar([CABECALHO, ['Qualquer', CPF_A, '', '', '']], 'coord.ur@teste.org');
    expect(JSON.stringify(a)).not.toContain('Fulana');
    expect(a.linhas[0].situacao).toBe('ja_cadastrada');
  });

  it('completa zeros de CPF, NIS e CEP digitados como número e aceita datas do Excel e dd/mm/aaaa', async () => {
    const a = await analisar([
      ['Nome', 'CPF', 'NIS', 'CEP', 'Nascimento'],
      ['Zeca Dias', 1234567890 /* 10 dígitos: vira 01234567890, válido */, 12345678901, 14300000, new Date('2012-01-31T00:00:00Z')],
      ['Zélia Dias', 11144477735, 12345678901, 1000000, '5/6/2013'],
    ]);
    expect(a.linhas[0].situacao).toBe('entra');
    expect(a.proposta.linhas[0].dados.cpf).toBe('01234567890');
    expect(a.linhas[1].situacao).toBe('entra');
    expect(a.proposta.linhas[1].dados).toMatchObject({ cpf: '11144477735', nis: '12345678901', cep: '01000000', dataNascimento: '2013-06-05' });
  });

  it('data em outro formato vira "Data de nascimento inválida"', async () => {
    const a = await analisar([CABECALHO, ['Ana Souza', '', '', '', 'ontem']]);
    expect(a.linhas[0].oQueFazer).toMatch(/Data de nascimento/);
  });

  it('exige coluna do nome, aba existente, linhas abaixo do cabeçalho e no máximo 500 pessoas', async () => {
    const abas = await abasDe([['CPF'], [CPF_A]]);
    await expect(analisarPessoas(p, await como('diretora@teste.org'), abas, { aba: 'Pessoas', cabecalho: 1, colunas: { cpf: 0 } }, AGORA)).rejects.toThrow('Escolha a coluna do nome.');
    await expect(analisarPessoas(p, await como('diretora@teste.org'), abas, { aba: 'Nada', cabecalho: 1, colunas: { nome: 0 } }, AGORA)).rejects.toThrow(/aba/);
    await expect(analisarPessoas(p, await como('diretora@teste.org'), abas, { aba: 'Pessoas', cabecalho: 2, colunas: { nome: 0 } }, AGORA)).rejects.toThrow(/nenhuma pessoa abaixo/);
    await expect(analisarPessoas(p, await como('diretora@teste.org'), abas, { aba: 'Pessoas', cabecalho: 1, colunas: { nome: 0, cpf: 0 } }, AGORA)).rejects.toThrow(/Cada coluna/);
    const muitas: Celula[][] = [['Nome'], ...Array.from({ length: MAXIMO_PESSOAS + 1 }, (_, i) => [`Pessoa Numero${String.fromCharCode(65 + (i % 26))}${String.fromCharCode(65 + Math.floor(i / 26))}`] as Celula[])];
    await expect(analisar(muitas)).rejects.toThrow(/mais de 500 pessoas/);
  });
});

describe('importar (refaz tudo)', () => {
  it('grava só quem entra, com papel atendido e sem vínculo, e audita só as colunas', async () => {
    const a = await analisar([CABECALHO, ['Ana Souza', CPF_B, '(16) 99999-0000', 'Cidade Modelo', '02/03/2015'], ['Beto Lima', '123', '', '', '']]);
    const r = await importarPessoas(p, await como('coord.ur@teste.org'), a.proposta, AGORA);
    expect(r).toEqual({ cadastradas: 1, deFora: [] });
    const [ana] = (await lerTabela(p, Pessoas)).todos().filter((x) => x.nome === 'Ana Souza');
    expect(ana).toMatchObject({ cpf: '11144477735', telefone: '(16) 99999-0000', cidade: 'Cidade Modelo', data_nascimento: '2015-03-02' });
    expect((await lerTabela(p, Papeis)).ativos().filter((x) => x.pessoa_id === ana.id).map((x) => x.papel)).toEqual(['atendido']);
    expect((await lerTabela(p, VinculosServico)).ativos().filter((v) => v.pessoa_id === ana.id)).toHaveLength(0);
    const auditoria = (await lerTabela(p, RegistrosAuditoria)).todos().filter((x) => x.registro_id === ana.id);
    expect(JSON.stringify(auditoria)).not.toContain('Cidade Modelo');
    expect(auditoria.some((x) => x.entidade === 'Pessoas' && x.acao === 'inclusao')).toBe(true);
  });

  it('enviar o mesmo arquivo de novo é seguro: quem já entrou vira "já está no cadastro"', async () => {
    const linhas = [CABECALHO, ['Ana Souza', CPF_B, '', '', ''], ['Caio Rocha', CPF_C, '', '', '']];
    const a = await analisar(linhas);
    await importarPessoas(p, await como('diretora@teste.org'), a.proposta, AGORA);
    const depois = await total();
    const b = await analisar(linhas);
    expect(b.linhas.map((l) => l.situacao)).toEqual(['ja_cadastrada', 'ja_cadastrada']);
    expect(await importarPessoas(p, await como('diretora@teste.org'), b.proposta, AGORA)).toEqual({ cadastradas: 0, deFora: [] });
    expect(await total()).toBe(depois);
  });

  it('nome e nascimento iguais só entram se a pessoa marcar "É outra pessoa"', async () => {
    await cadastrarPessoa(p, await como('diretora@teste.org'), { nome: 'José Alves', dataNascimento: '2010-05-05' }, AGORA);
    const a = await analisar([CABECALHO, ['Jose Alves', '', '', '', '2010-05-05']]);
    expect(a.proposta.linhas[0].avisoNome).toBe(true);
    const sem = await importarPessoas(p, await como('diretora@teste.org'), a.proposta, AGORA);
    expect(sem.cadastradas).toBe(0);
    expect(sem.deFora).toHaveLength(1);
    const com = await importarPessoas(p, await como('diretora@teste.org'), { ...a.proposta, outraPessoa: [2] }, AGORA);
    expect(com.cadastradas).toBe(1);
  });

  it('reconfere na gravação: quem virou duplicada entre o relatório e o clique não entra', async () => {
    const a = await analisar([CABECALHO, ['Ana Souza', CPF_B, '', '', ''], ['Caio Rocha', CPF_C, '', '', '']]);
    await cadastrarPessoa(p, await como('diretora@teste.org'), { nome: 'Chegou Antes', cpf: CPF_B }, AGORA);
    const r = await importarPessoas(p, await como('diretora@teste.org'), a.proposta, AGORA);
    expect(r.cadastradas).toBe(1);
    expect(r.deFora).toEqual([{ linha: 2, motivo: 'Já está no cadastro.' }]);
  });

  it('proposta adulterada é recusada e dado inválido na proposta não entra', async () => {
    const d = await como('diretora@teste.org');
    await expect(importarPessoas(p, d, { linhas: 'x' }, AGORA)).rejects.toThrow(ErroValidacao);
    const r = await importarPessoas(p, d, { linhas: [{ linha: 2, dados: { nome: 'A', cpf: '1' }, avisoNome: false }], outraPessoa: [] }, AGORA);
    expect(r.cadastradas).toBe(0);
    expect(r.deFora[0].linha).toBe(2);
    const muitas = Array.from({ length: MAXIMO_PESSOAS + 1 }, (_, i) => ({ linha: i + 2, dados: { nome: 'Fulano Teste' }, avisoNome: false }));
    await expect(importarPessoas(p, d, { linhas: muitas, outraPessoa: [] }, AGORA)).rejects.toThrow(/mais de 500/);
  });
});
