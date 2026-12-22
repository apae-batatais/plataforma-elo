/**
 * Talentos e "Aplicar atualização" (#378): as permissões do Talentos já fazem parte da estrutura inicial;
 * numa instituição em produção elas chegam aos perfis depois de "Aplicar atualização", e só então os itens
 * Cargos, Modelos de etapas e Vagas e candidatos aparecem em Administração.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Autorizador } from '@/nucleo/acesso/autorizador';
import { novoBancoMigrado } from '../apoio/banco-migrado';
import { ArmazenamentoNucleoBanco } from '@/nucleo/banco/armazenamento-banco';
import { lerTabela, lerTabelas, type Dados } from '@/nucleo/dados/tabela';
import { PERMISSOES_INICIAIS } from '@/nucleo/estrutura/dados-iniciais';
import { popularDadosFicticios } from '@/nucleo/estrutura/dados-ficticios';
import { conferirEstrutura, prepararEstrutura } from '@/nucleo/estrutura/preparar';
import { Atribuicoes, PerfilPermissoes, Servicos, Usuarios } from '@/nucleo/estrutura/tabelas';
import { navegacaoDoUsuario } from '@/plataforma/navegacao';
import { ESTRUTURA_DOS_MODULOS } from '@/plataforma/registro-modulos';
import { TABELAS_NO_BANCO } from '@/plataforma/registro-modulos';

const ITENS_TALENTOS = ['Vagas e candidatos', 'Cargos', 'Modelos de etapas', 'Divulgação do Talentos'];

/** Base "de antes": estrutura preparada e dados fictícios, sem nenhuma permissão `talentos.*` nos perfis. */
async function baseAntiga() {
  const banco = await novoBancoMigrado();
  const p: Dados = { armazenamento: new ArmazenamentoNucleoBanco(banco, TABELAS_NO_BANCO) };
  await prepararEstrutura(p, ESTRUTURA_DOS_MODULOS);
  await popularDadosFicticios(p);
  await banco.administrar((adm) => adm.consultar(`DELETE FROM nucleo.perfil_permissoes WHERE permissao LIKE 'talentos.%'`));
  return p;
}

async function autorizador(p: Dados, email: string) {
  const [u, a, pp, s] = await lerTabelas(p, [Usuarios, Atribuicoes, PerfilPermissoes, Servicos] as const);
  return new Autorizador(email, { usuarios: u.ativos(), atribuicoes: a.ativos(), perfilPermissoes: pp.ativos(), servicos: s.todos() });
}

const itensTalentos = (aut: Autorizador, estruturaPendente = false) =>
  navegacaoDoUsuario(aut, estruturaPendente)
    .filter((g) => g.titulo === 'Apps')
    .flatMap((g) => g.itens)
    .filter((i) => i.rotulo === 'Talentos')
    .flatMap((i) => i.filhos?.map((f) => f.rotulo) ?? []);

/** Administração não traz mais nenhuma tela do Talentos (ADR-054). */
const itensDeAdministracao = (aut: Autorizador) =>
  navegacaoDoUsuario(aut, false)
    .filter((g) => g.titulo === 'Administração')
    .flatMap((g) => g.itens.map((i) => i.rotulo))
    .filter((r) => ITENS_TALENTOS.includes(r));

const permissoesDoPerfil = async (p: Dados, perfil: string) =>
  (await lerTabela(p, PerfilPermissoes)).ativos().filter((x) => x.perfil === perfil && x.permissao.startsWith('talentos.')).map((x) => x.permissao).sort();

describe('Talentos: Aplicar atualização', () => {
  it('base sem as permissões: aponta o que falta; aplicar entrega aos perfis certos, sem duplicar', async () => {
    const p = await baseAntiga();
    const antes = await conferirEstrutura(p, ESTRUTURA_DOS_MODULOS);
    expect(antes.desatualizada).toBe(true);
    expect(antes.permissoesFaltando).toBeGreaterThan(0);
    expect(await permissoesDoPerfil(p, 'diretoria')).toEqual([]);

    await prepararEstrutura(p, ESTRUTURA_DOS_MODULOS);
    const todas = [
      'talentos.candidaturas.avancar',
      'talentos.candidaturas.ver_todas',
      'talentos.cargos.gerenciar',
      'talentos.divulgacao.gerenciar',
      'talentos.modelos_etapas.gerenciar',
      'talentos.vagas.gerenciar',
    ];
    expect(await permissoesDoPerfil(p, 'diretoria')).toEqual(todas);
    expect(await permissoesDoPerfil(p, 'departamento_pessoal')).toEqual(todas);
    expect(await permissoesDoPerfil(p, 'coordenacao_servico')).toEqual(['talentos.candidaturas.avancar']);
    expect(await permissoesDoPerfil(p, 'funcionario')).toEqual([]);
    expect(await permissoesDoPerfil(p, 'leitura')).toEqual([]);
    expect((await conferirEstrutura(p, ESTRUTURA_DOS_MODULOS)).desatualizada).toBe(false);

    // Rodar de novo não duplica nada.
    const depois = (await lerTabela(p, PerfilPermissoes)).todos().length;
    await prepararEstrutura(p, ESTRUTURA_DOS_MODULOS);
    expect((await lerTabela(p, PerfilPermissoes)).todos().length).toBe(depois);
  });

  it('menu de Administração: nada aparece antes; ', async () => {
    const p = await baseAntiga();
    for (const email of ['diretoria@exemplo.local', 'dp@exemplo.local', 'coord.ur@exemplo.local']) {
      expect(itensTalentos(await autorizador(p, email))).toEqual([]);
    }
    await prepararEstrutura(p, ESTRUTURA_DOS_MODULOS);
    expect(itensTalentos(await autorizador(p, 'diretoria@exemplo.local'))).toEqual(ITENS_TALENTOS);
    expect(itensTalentos(await autorizador(p, 'dp@exemplo.local'))).toEqual(ITENS_TALENTOS);
    expect(itensTalentos(await autorizador(p, 'coord.ur@exemplo.local'))).toEqual(['Vagas e candidatos']);
    expect(itensTalentos(await autorizador(p, 'coord.educacao@exemplo.local'))).toEqual(['Vagas e candidatos']);
    expect(itensTalentos(await autorizador(p, 'funcionario@exemplo.local'))).toEqual([]);
    expect(itensTalentos(await autorizador(p, 'leitura@exemplo.local'))).toEqual([]);
    // Nenhum item do Talentos sobra em Administração.
    for (const email of ['diretoria@exemplo.local', 'dp@exemplo.local', 'coord.ur@exemplo.local']) {
      expect(itensDeAdministracao(await autorizador(p, email))).toEqual([]);
    }
    // Com a estrutura pendente, nenhum item aparece.
    expect(itensTalentos(await autorizador(p, 'diretoria@exemplo.local'), true)).toEqual([]);
  });
});

describe('Talentos: guarda contra permissão esquecida', () => {
  function arquivos(dir: string): string[] {
    return readdirSync(dir).flatMap((n) => {
      const c = join(dir, n);
      return statSync(c).isDirectory() ? arquivos(c) : /\.(ts|tsx)$/.test(n) ? [c] : [];
    });
  }

  it('toda permissão talentos.* usada no código está ligada a algum perfil (manifesto)', () => {
    const fontes = [...arquivos('src/modulos/talentos').filter((f) => !f.includes('/testes/')), 'src/plataforma/navegacao.ts'];
    const usadas = new Set(fontes.flatMap((f) => readFileSync(f, 'utf8').match(/talentos\.[a-z_]+\.[a-z_]+/g) ?? []));
    // Também as permissões montadas por `talentos.${p}` em dados-iniciais valem: lemos o resultado, não o texto.
    const iniciais = new Set([...PERMISSOES_INICIAIS, ...(ESTRUTURA_DOS_MODULOS.permissoes ?? [])].map((x) => x.permissao));
    expect(usadas.size).toBeGreaterThan(0);
    expect([...usadas].filter((x) => !iniciais.has(x))).toEqual([]);
  });
});

describe('Talentos: ligações perfil ↔ permissão vêm do manifesto (ADR-054)', () => {
  it('os pares são exatamente os de antes e nenhum fica em PERMISSOES_INICIAIS', () => {
    const todas = [
      'talentos.candidaturas.avancar',
      'talentos.candidaturas.ver_todas',
      'talentos.cargos.gerenciar',
      'talentos.divulgacao.gerenciar',
      'talentos.modelos_etapas.gerenciar',
      'talentos.vagas.gerenciar',
    ];
    const pares = (ESTRUTURA_DOS_MODULOS.permissoes ?? []).filter((x) => x.permissao.startsWith('talentos.'));
    const por = (perfil: string) => pares.filter((x) => x.perfil === perfil).map((x) => x.permissao).sort();
    expect(por('departamento_pessoal')).toEqual(todas);
    expect(por('diretoria')).toEqual(todas);
    expect(por('coordenacao_servico')).toEqual(['talentos.candidaturas.avancar']);
    expect(pares).toHaveLength(13);
    expect(PERMISSOES_INICIAIS.filter((x) => x.permissao.startsWith('talentos.'))).toEqual([]);
  });

  it('Aplicar atualização numa base já preparada não acrescenta nem retira ligação do Talentos', async () => {
    const banco = await novoBancoMigrado();
    const p: Dados = { armazenamento: new ArmazenamentoNucleoBanco(banco, TABELAS_NO_BANCO) };
    await prepararEstrutura(p, ESTRUTURA_DOS_MODULOS);
    const antes = (await lerTabela(p, PerfilPermissoes)).todos().filter((x) => x.permissao.startsWith('talentos.')).map((x) => `${x.perfil}|${x.permissao}|${x.ativo}`).sort();
    expect(antes).toHaveLength(13);
    await prepararEstrutura(p, ESTRUTURA_DOS_MODULOS);
    const depois = (await lerTabela(p, PerfilPermissoes)).todos().filter((x) => x.permissao.startsWith('talentos.')).map((x) => `${x.perfil}|${x.permissao}|${x.ativo}`).sort();
    expect(depois).toEqual(antes);
    expect((await conferirEstrutura(p, ESTRUTURA_DOS_MODULOS)).desatualizada).toBe(false);
  });
});
