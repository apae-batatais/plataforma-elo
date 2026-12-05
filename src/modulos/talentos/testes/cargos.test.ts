import { describe, expect, it } from 'vitest';
import { ErroPermissao } from '@/nucleo/acesso/autorizador';
import { lerTabela } from '@/nucleo/armazenamento/tabela';
import { RegistrosAuditoria } from '@/nucleo/estrutura/tabelas';
import { ErroConflito } from '@/nucleo/armazenamento/tabela';
import {
  criarCaracteristica,
  criarCargo,
  criarPergunta,
  definirNivelEsperado,
  editarCargo,
  editarPergunta,
  listarCaracteristicas,
  listarCargos,
  mudarSituacaoCaracteristica,
  mudarSituacaoCargo,
  mudarSituacaoPergunta,
  retirarCaracteristicaDoCargo,
} from '../aplicacao/gestao';
import { aderenciaAoCargo, questionarioDoCargo } from '../aplicacao/questionario';
import { ErroTalentos } from '../dominio/regras';
import { ADMIN, AGORA, COORDENACAO, como, DIRETORIA, FUNCIONARIO, planilhasDeCargos, RH } from './apoio-gestao';

const o = { agora: AGORA };

async function cargoComPerguntas() {
  const p = await planilhasDeCargos();
  const rh = await como(p, RH);
  const { id: cargoId } = await criarCargo(p, rh, { nome: 'Cuidador' }, o);
  const { id: empatia } = await criarCaracteristica(p, rh, 'Empatia', o);
  const { id: paciencia } = await criarCaracteristica(p, rh, 'Paciência', o);
  await definirNivelEsperado(p, rh, { cargoId, caracteristicaId: empatia, nivel: 4 }, o);
  await definirNivelEsperado(p, rh, { cargoId, caracteristicaId: paciencia, nivel: 5 }, o);
  const q1 = (await criarPergunta(p, rh, { caracteristicaId: empatia, texto: 'Pergunta 1' }, o)).id;
  const q2 = (await criarPergunta(p, rh, { caracteristicaId: empatia, texto: 'Pergunta 2' }, o)).id;
  const q3 = (await criarPergunta(p, rh, { caracteristicaId: paciencia, texto: 'Pergunta 3' }, o)).id;
  return { p, rh, cargoId, empatia, paciencia, q1, q2, q3 };
}

describe('quem gerencia cargos', () => {
  it('RH/DP e Diretoria cadastram; os demais recebem ErroPermissao em tudo', async () => {
    const p = await planilhasDeCargos();
    for (const email of [RH, DIRETORIA]) expect((await como(p, email)).temPermissao('talentos.cargos.gerenciar')).toBe(true);
    for (const email of [ADMIN, FUNCIONARIO, COORDENACAO]) {
      const quem = await como(p, email);
      expect(quem.temPermissao('talentos.cargos.gerenciar')).toBe(false);
      await expect(criarCargo(p, quem, { nome: 'Cargo X' }, o)).rejects.toThrow(ErroPermissao);
      await expect(criarCaracteristica(p, quem, 'Característica X', o)).rejects.toThrow(ErroPermissao);
      await expect(criarPergunta(p, quem, { caracteristicaId: 'x', texto: 'P' }, o)).rejects.toThrow(ErroPermissao);
      await expect(definirNivelEsperado(p, quem, { cargoId: 'x', caracteristicaId: 'y', nivel: 3 }, o)).rejects.toThrow(ErroPermissao);
      await expect(listarCargos(p, quem)).rejects.toThrow(ErroPermissao);
      await expect(listarCaracteristicas(p, quem)).rejects.toThrow(ErroPermissao);
      await expect(mudarSituacaoCargo(p, quem, 'x', 1, false, o)).rejects.toThrow(ErroPermissao);
      await expect(editarPergunta(p, quem, 'x', 1, 'T', o)).rejects.toThrow(ErroPermissao);
    }
    expect(await lerTabela(p, (await import('../dados/tabelas')).Cargos).then((t) => t.todos().map((c) => c.nome))).toEqual([]);
  });
});

describe('cargos e características', () => {
  it('cadastra cargo, característica e nível, e lista com o nível esperado', async () => {
    const { p, rh, cargoId, empatia } = await cargoComPerguntas();
    const lista = await listarCargos(p, rh);
    const cargo = lista.find((c) => c.id === cargoId)!;
    expect(cargo.caracteristicas.map((c) => [c.nome, c.nivel])).toEqual([['Empatia', 4], ['Paciência', 5]]);
    await definirNivelEsperado(p, rh, { cargoId, caracteristicaId: empatia, nivel: 2 }, o);
    const depois = (await listarCargos(p, rh)).find((c) => c.id === cargoId)!;
    expect(depois.caracteristicas.find((c) => c.nome === 'Empatia')!.nivel).toBe(2);
    expect(depois.caracteristicas).toHaveLength(2);
  });

  it('a mesma característica serve a mais de um cargo, com níveis diferentes', async () => {
    const { p, rh, paciencia, cargoId } = await cargoComPerguntas();
    const { id: outro } = await criarCargo(p, rh, { nome: 'Outro cargo' }, o);
    await definirNivelEsperado(p, rh, { cargoId: outro, caracteristicaId: paciencia, nivel: 3 }, o);
    const lista = await listarCargos(p, rh);
    expect(lista.find((c) => c.id === cargoId)!.caracteristicas.find((c) => c.nome === 'Paciência')!.nivel).toBe(5);
    expect(lista.find((c) => c.id === outro)!.caracteristicas[0].nivel).toBe(3);
    // A pergunta é a mesma nos dois cargos.
    const [a, b] = [await questionarioDoCargo(p, cargoId), await questionarioDoCargo(p, outro)];
    expect(b.map((q) => q.texto)).toEqual(['Pergunta 3']);
    expect(a.map((q) => q.id)).toContain(b[0].id);
  });

  it('recusa nível fora de 1 a 5, nome repetido e nome vazio', async () => {
    const { p, rh, cargoId, empatia } = await cargoComPerguntas();
    for (const nivel of [0, 6, 2.5]) await expect(definirNivelEsperado(p, rh, { cargoId, caracteristicaId: empatia, nivel }, o)).rejects.toThrow(/de 1 a 5/);
    await expect(criarCargo(p, rh, { nome: ' cuidador ' }, o)).rejects.toThrow(/já existe/i);
    await expect(criarCaracteristica(p, rh, 'EMPATIA', o)).rejects.toThrow(/já existe/i);
    await expect(criarCargo(p, rh, { nome: '   ' }, o)).rejects.toThrow(ErroTalentos);
  });

  it('editar cargo confere a versão lida', async () => {
    const { p, rh, cargoId } = await cargoComPerguntas();
    const v = (await listarCargos(p, rh)).find((c) => c.id === cargoId)!.versao;
    await editarCargo(p, rh, cargoId, v, { nome: 'Cuidador social', descricao: 'Descrição' }, o);
    await expect(editarCargo(p, rh, cargoId, v, { nome: 'Outro nome' }, o)).rejects.toThrow(ErroConflito);
  });

  it('nada é apagado: desativar mantém o registro e reativar devolve', async () => {
    const { p, rh, cargoId } = await cargoComPerguntas();
    const v = (await listarCargos(p, rh)).find((c) => c.id === cargoId)!.versao;
    await mudarSituacaoCargo(p, rh, cargoId, v, false, o);
    const desativado = (await listarCargos(p, rh)).find((c) => c.id === cargoId)!;
    expect(desativado.ativo).toBe(false);
    await expect(mudarSituacaoCargo(p, rh, cargoId, desativado.versao, false, o)).rejects.toThrow(/já está desativado/);
    await mudarSituacaoCargo(p, rh, cargoId, desativado.versao, true, o);
    expect((await listarCargos(p, rh)).find((c) => c.id === cargoId)!.ativo).toBe(true);
  });

  it('retirar característica do cargo e ligar de novo reaproveita a linha', async () => {
    const { p, rh, cargoId, empatia } = await cargoComPerguntas();
    const ligacao = (await listarCargos(p, rh)).find((c) => c.id === cargoId)!.caracteristicas.find((c) => c.caracteristicaId === empatia)!;
    await retirarCaracteristicaDoCargo(p, rh, ligacao.ligacaoId, ligacao.versao, o);
    expect((await listarCargos(p, rh)).find((c) => c.id === cargoId)!.caracteristicas.map((c) => c.nome)).toEqual(['Paciência']);
    await definirNivelEsperado(p, rh, { cargoId, caracteristicaId: empatia, nivel: 3 }, o);
    const volta = (await listarCargos(p, rh)).find((c) => c.id === cargoId)!.caracteristicas.find((c) => c.caracteristicaId === empatia)!;
    expect([volta.ligacaoId, volta.nivel]).toEqual([ligacao.ligacaoId, 3]);
  });

  it('grava auditoria só com as colunas, nunca os valores', async () => {
    const { p } = await cargoComPerguntas();
    const registros = (await lerTabela(p, RegistrosAuditoria)).todos().filter((r) => r.entidade === 'Cargos' && r.usuario === RH);
    expect(registros).toHaveLength(1);
    expect(registros[0].acao).toBe('inclusao');
    expect(JSON.parse(registros[0].detalhes!)).toEqual({ colunas: ['nome', 'descricao'] });
    expect(registros[0].detalhes).not.toContain('Cuidador');
  });
});

describe('questionário e desativação (regra 14)', () => {
  it('questionário traz só pergunta ativa, de característica ativa e ligada ao cargo; nunca o nível esperado', async () => {
    const { p, rh, cargoId, empatia, q2, q3 } = await cargoComPerguntas();
    expect((await questionarioDoCargo(p, cargoId)).map((q) => q.texto)).toEqual(['Pergunta 1', 'Pergunta 2', 'Pergunta 3']);
    const perguntas = (await listarCaracteristicas(p, rh)).flatMap((c) => c.perguntas);
    await mudarSituacaoPergunta(p, rh, q2, perguntas.find((q) => q.id === q2)!.versao, false, o);
    expect((await questionarioDoCargo(p, cargoId)).map((q) => q.texto)).toEqual(['Pergunta 1', 'Pergunta 3']);
    const car = (await listarCaracteristicas(p, rh)).find((c) => c.id === empatia)!;
    await mudarSituacaoCaracteristica(p, rh, empatia, car.versao, false, o);
    const q = await questionarioDoCargo(p, cargoId);
    expect(q.map((x) => x.id)).toEqual([q3]);
    for (const pergunta of q) expect(Object.keys(pergunta).sort()).toEqual(['caracteristicaId', 'escalaMax', 'id', 'texto']);
  });

  it('cargo desativado não gera questionário', async () => {
    const { p, rh, cargoId } = await cargoComPerguntas();
    const v = (await listarCargos(p, rh)).find((c) => c.id === cargoId)!.versao;
    await mudarSituacaoCargo(p, rh, cargoId, v, false, o);
    expect(await questionarioDoCargo(p, cargoId)).toEqual([]);
  });

  it('pergunta desativada continua guardada e entra na aderência de quem já respondeu; característica desativada sai do cargo novo', async () => {
    const { p, rh, cargoId, empatia, paciencia, q1, q2, q3 } = await cargoComPerguntas();
    // Empatia (esperado 4): respostas 5 e 4 → média 4,5 → alta. Paciência (esperado 5): resposta 2 → baixa.
    const respostas = [{ perguntaId: q1, valor: 5 }, { perguntaId: q2, valor: 4 }, { perguntaId: q3, valor: 2 }];
    expect(await aderenciaAoCargo(p, cargoId, respostas)).toEqual([
      { caracteristicaId: empatia, faixa: 'alta' },
      { caracteristicaId: paciencia, faixa: 'baixa' },
    ]);
    const car = (await listarCaracteristicas(p, rh)).find((c) => c.id === paciencia)!;
    await mudarSituacaoCaracteristica(p, rh, paciencia, car.versao, false, o);
    expect((await aderenciaAoCargo(p, cargoId, respostas)).map((a) => a.caracteristicaId)).toEqual([empatia]);
    // O registro da pergunta ainda existe (nada foi apagado).
    expect((await listarCaracteristicas(p, rh)).find((c) => c.id === paciencia)!.perguntas).toHaveLength(1);
  });

  it('pergunta repetida na mesma característica é recusada; texto longo também', async () => {
    const { p, rh, empatia } = await cargoComPerguntas();
    await expect(criarPergunta(p, rh, { caracteristicaId: empatia, texto: ' pergunta 1 ' }, o)).rejects.toThrow(/já tem uma pergunta igual/);
    await expect(criarPergunta(p, rh, { caracteristicaId: empatia, texto: 'x'.repeat(301) }, o)).rejects.toThrow(/300/);
  });

  it('a demonstração traz um cargo de exemplo com características e perguntas', async () => {
    const p = await planilhasDeCargos();
    const { popularCargosFicticios } = await import('../dados/ficticios');
    await popularCargosFicticios(p, AGORA);
    const rh = await como(p, RH);
    const cargos = await listarCargos(p, rh);
    const exemplo = cargos.find((c) => c.nome === 'Cargo de exemplo')!;
    expect(exemplo.caracteristicas.map((c) => c.nivel)).toEqual([5, 3]);
    expect((await questionarioDoCargo(p, exemplo.id)).length).toBe(2);
  });
});
