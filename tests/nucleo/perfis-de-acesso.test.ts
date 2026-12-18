/**
 * Perfis de acesso editáveis e níveis ler/escrever/excluir (ADR-049, issue #375).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { Autorizador, ErroPermissao } from '@/nucleo/acesso/autorizador';
import { atribuirPerfil, cadastrarServico, cadastrarUsuario, ErroValidacao, excluirServico } from '@/nucleo/acesso/gestao';
import { abrirPerfil, criarPerfil, encerrarPerfil, listarPerfis, reativarPerfil, salvarPerfil } from '@/nucleo/acesso/perfis';
import { encadearNiveis } from '@/nucleo/acesso/permissoes';
import { ErroConflito, inserir, lerTabela, lerTabelas, type Dados } from '@/nucleo/dados/tabela';
import { conferirEstrutura, prepararEstrutura } from '@/nucleo/estrutura/preparar';
import { Atribuicoes, PerfilPermissoes, Perfis, RegistrosAuditoria, Servicos, Usuarios } from '@/nucleo/estrutura/tabelas';
import { navegacaoDoUsuario } from '@/plataforma/navegacao';
import { dadosDeTeste } from '../apoio/dados-teste';

let p: Dados;
const D = 'inst-a-exemplo.org.br';

async function como(email: string, opcoes: { administradorInicial?: boolean } = {}) {
  const [u, a, pp, s] = await lerTabelas(p, [Usuarios, Atribuicoes, PerfilPermissoes, Servicos] as const);
  return new Autorizador(email, { usuarios: u.ativos(), atribuicoes: a.ativos(), perfilPermissoes: pp.ativos(), servicos: s.todos() }, opcoes);
}
const admin = () => como(`adm@${D}`, { administradorInicial: true });

beforeEach(async () => {
  p = await dadosDeTeste();
});

describe('migração das permissões antigas', () => {
  it('perfil com permissões antigas ganha as novas, a antiga sai (menos organizacao) e repetir não muda nada', async () => {
    await inserir(p, Perfis, { codigo: 'antigo', nome: 'Antigo' }, { email: 't' });
    for (const permissao of ['core.pessoas.ver', 'core.pessoas.editar', 'core.acessos.gerenciar', 'core.organizacao.gerenciar']) {
      await inserir(p, PerfilPermissoes, { perfil: 'antigo', permissao }, { email: 't' });
    }
    expect((await conferirEstrutura(p)).desatualizada).toBe(true);
    const r = await prepararEstrutura(p);
    expect(r.ajustes.join()).toMatch(/permissões novas/);
    const ativas = (await lerTabela(p, PerfilPermissoes)).ativos().filter((x) => x.perfil === 'antigo').map((x) => x.permissao);
    expect(ativas).toEqual(expect.arrayContaining(['core.pessoas.ler', 'core.pessoas.escrever', 'core.pessoas.excluir', 'core.acessos.ler', 'core.acessos.excluir', 'core.servicos.escrever', 'core.areas.excluir', 'core.unidades.ler', 'core.organizacao.gerenciar']));
    expect(ativas).not.toContain('core.pessoas.ver');
    expect(ativas).not.toContain('core.pessoas.editar');
    expect(ativas).not.toContain('core.acessos.gerenciar');
    expect((await conferirEstrutura(p)).desatualizada).toBe(false);
    expect((await prepararEstrutura(p)).ajustes).toEqual([]);
  });

  it('não devolve permissão retirada pela tela', async () => {
    const adm = await admin();
    await salvarPerfil(p, adm, 'diretoria', (await abrirPerfil(p, adm, 'diretoria')).versao, {
      nome: 'Diretoria', permissoes: ['core.pessoas.ler'],
    });
    await prepararEstrutura(p);
    const ativas = (await lerTabela(p, PerfilPermissoes)).ativos().filter((x) => x.perfil === 'diretoria').map((x) => x.permissao);
    expect(ativas).toContain('core.pessoas.ler');
    expect(ativas).not.toContain('core.pessoas.escrever');
    expect(ativas).not.toContain('core.pessoas.excluir');
  });
});

describe('perfis fixos mantêm o que faziam', () => {
  it('Diretoria e Coordenação leem, escrevem e encerram pessoas; Técnico só lê; Leitura nada', async () => {
    const quem = async (perfil: string) => {
      await cadastrarUsuario(p, await admin(), { email: `${perfil}@${D}`, nome: perfil }, D);
      await atribuirPerfil(p, await admin(), { email: `${perfil}@${D}`, perfil, escopoTipo: 'global', escopo: null });
      return como(`${perfil}@${D}`);
    };
    const dir = await quem('diretoria');
    expect(['ler', 'escrever', 'excluir'].map((n) => dir.temPermissao(`core.pessoas.${n}`))).toEqual([true, true, true]);
    const tec = await quem('tecnico_avaliador');
    expect(['ler', 'escrever', 'excluir'].map((n) => tec.temPermissao(`core.pessoas.${n}`))).toEqual([true, false, false]);
    const leit = await quem('leitura');
    expect(leit.temPermissao('core.pessoas.ler')).toBe(false);
  });
});

describe('criar e editar perfis', () => {
  it('só quem tem core.perfis.gerenciar lista e cria', async () => {
    await cadastrarUsuario(p, await admin(), { email: `ana@${D}`, nome: 'Ana' }, D);
    await atribuirPerfil(p, await admin(), { email: `ana@${D}`, perfil: 'diretoria', escopoTipo: 'global', escopo: null });
    const ana = await como(`ana@${D}`);
    await expect(listarPerfis(p, ana)).rejects.toThrow(ErroPermissao);
    await expect(criarPerfil(p, ana, { nome: 'X', permissoes: ['core.pessoas.ler'] })).rejects.toThrow(ErroPermissao);
    expect((await listarPerfis(p, await admin())).length).toBeGreaterThan(5);
  });

  it('Recepção: só lê Pessoas e Serviços e não vê botões nem consegue gravar', async () => {
    const adm = await admin();
    const codigo = await criarPerfil(p, adm, { nome: 'Recepção', descricao: 'Atendimento', permissoes: ['core.pessoas.ler', 'core.servicos.ler'] });
    expect(codigo).toBe('recepcao');
    await cadastrarUsuario(p, await admin(), { email: `rec@${D}`, nome: 'Rita' }, D);
    await atribuirPerfil(p, await admin(), { email: `rec@${D}`, perfil: codigo, escopoTipo: 'global', escopo: null });
    const rec = await como(`rec@${D}`);
    expect(rec.temPermissao('core.pessoas.ler')).toBe(true);
    expect(rec.temPermissao('core.pessoas.escrever')).toBe(false);
    const menu = navegacaoDoUsuario(rec, false).flatMap((g) => g.itens.map((i) => i.rotulo));
    expect(menu).toContain('Serviços');
    expect(menu).not.toContain('Áreas');
    expect(menu).not.toContain('Acessos');
    expect(menu).not.toContain('Perfis de acesso');
    await expect(cadastrarServico(p, rec, { codigo: 'x', nome: 'X', unidade: 'sede', area: 'saude', vagas: null })).rejects.toThrow(ErroPermissao);
    await expect(listarPerfis(p, rec)).rejects.toThrow(ErroPermissao);
  });

  it('Administrador vê o item no menu', async () => {
    const menu = navegacaoDoUsuario(await admin(), false).flatMap((g) => g.itens.map((i) => i.rotulo));
    expect(menu).toContain('Perfis de acesso');
  });

  it('nome obrigatório e único; ao menos uma permissão; níveis encadeados', async () => {
    const adm = await admin();
    await expect(criarPerfil(p, adm, { nome: 'A', permissoes: ['core.pessoas.ler'] })).rejects.toThrow(/2 a 60/);
    await expect(criarPerfil(p, adm, { nome: 'Vazio', permissoes: [] })).rejects.toThrow(/ao menos uma/);
    await expect(criarPerfil(p, adm, { nome: 'Torto', permissoes: ['core.pessoas.excluir'] })).rejects.toThrow(ErroValidacao);
    await criarPerfil(p, adm, { nome: 'Recepção', permissoes: ['core.pessoas.ler'] });
    await expect(criarPerfil(p, adm, { nome: 'RECEPCAO', permissoes: ['core.pessoas.ler'] })).rejects.toThrow(/Já existe/);
    expect([...encadearNiveis(['core.areas.excluir'])].sort()).toEqual(['core.areas.escrever', 'core.areas.excluir', 'core.areas.ler']);
  });

  it('mudança vale na próxima ação, sem sair; auditoria só com colunas', async () => {
    const adm = await admin();
    await cadastrarUsuario(p, adm, { email: `c@${D}`, nome: 'Cris' }, D);
    await atribuirPerfil(p, adm, { email: `c@${D}`, perfil: 'coordenacao_servico', escopoTipo: 'global', escopo: null });
    expect((await como(`c@${D}`)).temPermissao('core.pessoas.excluir')).toBe(true);
    const aberto = await abrirPerfil(p, adm, 'coordenacao_servico');
    expect(aberto.emUso).toBe(1);
    await salvarPerfil(p, adm, 'coordenacao_servico', aberto.versao, { nome: aberto.nome, descricao: aberto.descricao, permissoes: ['core.pessoas.ler', 'core.pessoas.escrever', 'core.vinculos.editar'] });
    const c = await como(`c@${D}`);
    expect(c.temPermissao('core.pessoas.excluir')).toBe(false);
    expect(c.temPermissao('core.pessoas.escrever')).toBe(true);
    // Permissões de apps (fora da tela) continuam.
    expect((await abrirPerfil(p, adm, 'coordenacao_servico')).outras).toContain('plataforma.servicos.ver');
    // Recolocar reativa a mesma linha.
    const depois = await abrirPerfil(p, adm, 'coordenacao_servico');
    const antes = (await lerTabela(p, PerfilPermissoes)).todos().length;
    await salvarPerfil(p, adm, 'coordenacao_servico', depois.versao, { nome: depois.nome, descricao: depois.descricao, permissoes: [...depois.marcadas, 'core.pessoas.excluir'] });
    expect((await lerTabela(p, PerfilPermissoes)).todos().length).toBe(antes);
    const aud = (await lerTabela(p, RegistrosAuditoria)).todos().filter((x) => x.entidade === 'PerfilPermissoes');
    expect(aud.length).toBeGreaterThan(0);
    expect(aud.every((x) => !/@/.test(x.detalhes ?? ''))).toBe(true);
  });

  it('conflito de versão não grava', async () => {
    const adm = await admin();
    const a = await abrirPerfil(p, adm, 'leitura');
    await salvarPerfil(p, adm, 'leitura', a.versao, { nome: 'Leitura', permissoes: ['core.pessoas.ler'] });
    await expect(salvarPerfil(p, adm, 'leitura', a.versao, { nome: 'Leitura 2', permissoes: ['core.pessoas.ler'] })).rejects.toThrow(ErroConflito);
  });

  it('perfil sem nenhuma permissão não salva', async () => {
    const adm = await admin();
    await inserir(p, Perfis, { codigo: 'vazio', nome: 'Vazio' }, { email: 't' });
    const a = await abrirPerfil(p, adm, 'vazio');
    await expect(salvarPerfil(p, adm, 'vazio', a.versao, { nome: 'Vazio', permissoes: [] })).rejects.toThrow(/ao menos uma/);
  });

  it('o Administrador não perde Acessos nem a edição de perfis', async () => {
    const adm = await admin();
    const a = await abrirPerfil(p, adm, 'administrador_plataforma');
    await expect(
      salvarPerfil(p, adm, 'administrador_plataforma', a.versao, { nome: a.nome, permissoes: a.marcadas.filter((x) => x !== 'core.perfis.gerenciar') }),
    ).rejects.toThrow(/Administrador/);
  });

  it('trava de escalada: quem não tem a permissão não a concede', async () => {
    const adm = await admin();
    const gerente = await criarPerfil(p, adm, { nome: 'Gerente de perfis', permissoes: ['core.perfis.gerenciar', 'core.pessoas.ler'] });
    await cadastrarUsuario(p, adm, { email: `g@${D}`, nome: 'Gil' }, D);
    await atribuirPerfil(p, adm, { email: `g@${D}`, perfil: gerente, escopoTipo: 'global', escopo: null });
    const g = await como(`g@${D}`);
    await expect(criarPerfil(p, g, { nome: 'Poderoso', permissoes: ['core.acessos.excluir', 'core.acessos.escrever', 'core.acessos.ler'] })).rejects.toThrow(/não tem/);
    const meu = await abrirPerfil(p, g, gerente);
    await expect(salvarPerfil(p, g, gerente, meu.versao, { nome: meu.nome, permissoes: [...meu.marcadas, 'core.perfis.gerenciar', 'core.acessos.ler'] })).rejects.toThrow(/mesmo usa/);
    await criarPerfil(p, g, { nome: 'Só leitura', permissoes: ['core.pessoas.ler'] });
  });

  it('encerrar: perfil fixo não; perfil em uso não; sem uso sim, e reativa', async () => {
    const adm = await admin();
    const f = await abrirPerfil(p, adm, 'leitura');
    await expect(encerrarPerfil(p, adm, 'leitura', f.versao)).rejects.toThrow(/fixo/);
    const cod = await criarPerfil(p, adm, { nome: 'Temporário', permissoes: ['core.pessoas.ler'] });
    await cadastrarUsuario(p, adm, { email: `t@${D}`, nome: 'Teo' }, D);
    await atribuirPerfil(p, adm, { email: `t@${D}`, perfil: cod, escopoTipo: 'global', escopo: null });
    await expect(encerrarPerfil(p, adm, cod, (await abrirPerfil(p, adm, cod)).versao)).rejects.toThrow(/usando/);
    const atrib = (await lerTabela(p, Atribuicoes)).todos().find((x) => x.perfil === cod)!;
    const { encerrarAtribuicao } = await import('@/nucleo/acesso/gestao');
    await encerrarAtribuicao(p, adm, atrib.id, atrib.versao);
    await encerrarPerfil(p, adm, cod, (await abrirPerfil(p, adm, cod)).versao);
    expect((await abrirPerfil(p, adm, cod)).ativo).toBe(false);
    await reativarPerfil(p, adm, cod, (await abrirPerfil(p, adm, cod)).versao);
    expect((await abrirPerfil(p, adm, cod)).ativo).toBe(true);
  });
});

describe('níveis nos cadastros', () => {
  it('excluir serviço exige o nível excluir; escrever não basta', async () => {
    const adm = await admin();
    const cod = await criarPerfil(p, adm, { nome: 'Cadastrador', permissoes: ['core.servicos.ler', 'core.servicos.escrever'] });
    await cadastrarUsuario(p, adm, { email: `s@${D}`, nome: 'Sol' }, D);
    await atribuirPerfil(p, adm, { email: `s@${D}`, perfil: cod, escopoTipo: 'global', escopo: null });
    const s = await como(`s@${D}`);
    await cadastrarServico(p, s, { codigo: 'novo', nome: 'Novo', unidade: 'sede', area: 'saude', vagas: null });
    const novo = (await lerTabela(p, Servicos)).todos().find((x) => x.codigo === 'novo')!;
    await expect(excluirServico(p, s, novo.id, novo.versao)).rejects.toThrow(ErroPermissao);
    await excluirServico(p, adm, novo.id, novo.versao);
  });
});
