import { describe, expect, it } from 'vitest';
import { ErroPermissao } from '@/nucleo/acesso/autorizador';
import { lerTabela } from '@/nucleo/dados/tabela';
import { RegistrosAuditoria } from '@/nucleo/estrutura/tabelas';
import { Candidatos, Candidaturas, CandidaturasAderencia, EtapasDoModelo, HistoricoEtapaCandidatura, RespostasFit, Vagas } from '../dados/tabelas';
import { popularTalentosFicticio } from '../dados/ficticios';
import { candidatar, minhasCandidaturas, questionarioDaCandidatura, responderQuestionario, vagasAbertas } from '../aplicacao/candidatura';
import { copiarModelo, criarModelo, editarModelo, listarModelos, mudarSituacaoModelo } from '../aplicacao/modelos';
import { etapasDaVaga } from '../aplicacao/processo';
import { abrirVaga, avancarEtapa, candidaturasEsperandoDecisao, candidatosDaVaga, decidirCandidatura, detalheDaCandidatura, encerrarVaga, listarVagas, voltarEtapa } from '../aplicacao/vagas';
import { ErroAcessoCandidato, ErroTalentos } from '../dominio/regras';
import { ADMIN, AGORA, COORDENACAO, como, DIRETORIA, FUNCIONARIO, planilhasDeCargos, RH } from './apoio-gestao';

const o = { agora: AGORA };
const COORD_OUTRA_AREA = 'coord.ur@exemplo.local';

async function cenario() {
  const p = await planilhasDeCargos();
  await popularTalentosFicticio(p, AGORA);
  const rh = await como(p, RH);
  const candidatos = await lerTabela(p, Candidatos);
  const sessao = (n: number) => ({ tipo: 'candidato' as const, candidatoId: candidatos.todos().find((c) => c.email === `candidato${n}@exemplo.invalid`)!.id });
  const cargos = await lerTabela(p, (await import('../dados/tabelas')).Cargos);
  const cargoId = cargos.todos()[0].id;
  const { id: modeloId } = await criarModelo(p, rh, { nome: 'Triagem e entrevista', etapas: ['Triagem de currículo', 'Entrevista com RH', 'Proposta/admissão'] }, o);
  const { id: vagaId } = await abrirVaga(p, rh, { titulo: 'Vaga de exemplo', cargoId, tipo: 'vaga', modeloId, area: 'educacao' }, o);
  return { p, rh, sessao, cargoId, modeloId, vagaId, coord: await como(p, COORDENACAO), outra: await como(p, COORD_OUTRA_AREA) };
}

async function respostasDoCargo(p: Awaited<ReturnType<typeof cenario>>['p'], s: ReturnType<Awaited<ReturnType<typeof cenario>>['sessao']>, candidaturaId: string, valor: number) {
  const { perguntas } = await questionarioDaCandidatura(p, s, candidaturaId);
  await responderQuestionario(p, s, candidaturaId, perguntas.map((q) => ({ perguntaId: q.id, valor })), AGORA);
  return perguntas;
}

describe('modelos de etapas', () => {
  it('só quem tem a permissão cadastra; coordenação e administrador recebem ErroPermissao', async () => {
    const { p } = await cenario();
    for (const email of [ADMIN, FUNCIONARIO, COORDENACAO]) {
      const quem = await como(p, email);
      await expect(criarModelo(p, quem, { nome: 'X', etapas: ['Testes'] }, o)).rejects.toThrow(ErroPermissao);
      await expect(listarModelos(p, quem)).rejects.toThrow(ErroPermissao);
    }
    expect((await como(p, DIRETORIA)).temPermissao('talentos.modelos_etapas.gerenciar')).toBe(true);
  });

  it('no máximo 6 etapas, sem repetir e sem o nome reservado "Questionário"', async () => {
    const { p, rh } = await cenario();
    const sete = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    await expect(criarModelo(p, rh, { nome: 'Longo', etapas: sete }, o)).rejects.toThrow(/no máximo 6/);
    await expect(criarModelo(p, rh, { nome: 'Vazio', etapas: [] }, o)).rejects.toThrow(ErroTalentos);
    await expect(criarModelo(p, rh, { nome: 'Repete', etapas: ['Testes', 'testes'] }, o)).rejects.toThrow(/repetidas/);
    await expect(criarModelo(p, rh, { nome: 'Reservado', etapas: ['Questionário'] }, o)).rejects.toThrow(/primeira etapa/);
    await criarModelo(p, rh, { nome: 'Seis', etapas: sete.slice(0, 6) }, o);
  });

  it('modelo de vaga aberta não muda nem desativa; copiar dá um modelo novo e editável', async () => {
    const { p, rh, modeloId } = await cenario();
    const m = (await listarModelos(p, rh)).find((x) => x.id === modeloId)!;
    expect(m.emUso).toBe(true);
    await expect(editarModelo(p, rh, modeloId, m.versao, { nome: m.nome, etapas: ['Testes'] }, o)).rejects.toThrow(/Copiar para um modelo novo/);
    await expect(mudarSituacaoModelo(p, rh, modeloId, m.versao, false, o)).rejects.toThrow(/vaga aberta/);
    const { id } = await copiarModelo(p, rh, modeloId, 'Cópia', o);
    const c = (await listarModelos(p, rh)).find((x) => x.id === id)!;
    expect(c.etapas).toEqual(m.etapas);
    await editarModelo(p, rh, id, c.versao, { nome: 'Cópia', etapas: ['Testes', 'Entrevista com o gestor'] }, o);
    expect((await listarModelos(p, rh)).find((x) => x.id === id)!.etapas).toEqual(['Testes', 'Entrevista com o gestor']);
  });

  it('etapa retirada fica guardada (nada é apagado) e a posição pode ser reaproveitada', async () => {
    const { p, rh } = await cenario();
    const { id } = await criarModelo(p, rh, { nome: 'Curto', etapas: ['Testes', 'Dinâmica em grupo', 'Entrevista com RH'] }, o);
    let v = (await listarModelos(p, rh)).find((x) => x.id === id)!.versao;
    await editarModelo(p, rh, id, v, { nome: 'Curto', etapas: ['Testes'] }, o);
    const todas = (await lerTabela(p, EtapasDoModelo)).todos().filter((e) => e.modelo_id === id);
    expect(todas).toHaveLength(3);
    expect(todas.filter((e) => e.ativo)).toHaveLength(1);
    v = (await listarModelos(p, rh)).find((x) => x.id === id)!.versao;
    await editarModelo(p, rh, id, v, { nome: 'Curto', etapas: ['Testes', 'Entrevista com o gestor'] }, o);
    expect((await listarModelos(p, rh)).find((x) => x.id === id)!.etapas).toEqual(['Testes', 'Entrevista com o gestor']);
  });
});

describe('vagas', () => {
  it('só quem tem talentos.vagas.gerenciar abre e encerra; coordenador não', async () => {
    const { p, coord, cargoId, modeloId, vagaId } = await cenario();
    await expect(abrirVaga(p, coord, { titulo: 'X', cargoId, tipo: 'vaga', modeloId, area: 'educacao' }, o)).rejects.toThrow(ErroPermissao);
    await expect(encerrarVaga(p, coord, vagaId, 1, o)).rejects.toThrow(ErroPermissao);
    const dir = await como(p, DIRETORIA);
    await abrirVaga(p, dir, { titulo: 'Da Diretoria', cargoId, tipo: 'vaga', modeloId, servico: 'escola' }, o);
  });

  it('vaga exige cargo ativo, modelo ativo e área ou serviço; banco de talentos não tem modelo', async () => {
    const { p, rh, cargoId, modeloId } = await cenario();
    await expect(abrirVaga(p, rh, { titulo: 'Sem área', cargoId, tipo: 'vaga', modeloId }, o)).rejects.toThrow(/área ou o serviço/);
    await expect(abrirVaga(p, rh, { titulo: 'Sem modelo', cargoId, tipo: 'vaga', area: 'educacao' }, o)).rejects.toThrow(/modelo/);
    await expect(abrirVaga(p, rh, { titulo: 'Cargo ruim', cargoId: 'nao-existe', tipo: 'vaga', modeloId, area: 'educacao' }, o)).rejects.toThrow(/cargo/);
    await expect(abrirVaga(p, rh, { titulo: 'Banco', cargoId, tipo: 'banco_talentos', modeloId }, o)).rejects.toThrow(/banco de talentos/);
    const { id } = await abrirVaga(p, rh, { titulo: 'Banco', cargoId, tipo: 'banco_talentos' }, o);
    expect((await lerTabela(p, Vagas)).porId(id)!.modelo_etapas_id).toBeNull();
  });

  it('toda vaga tem "Questionário" como etapa 0, antes de qualquer etapa do modelo; o banco só tem ele', async () => {
    const { p, rh, cargoId, vagaId } = await cenario();
    const vaga = (await lerTabela(p, Vagas)).porId(vagaId)!;
    expect(await etapasDaVaga(p, vaga)).toEqual([
      { ordem: 0, nome: 'Questionário' },
      { ordem: 1, nome: 'Triagem de currículo' },
      { ordem: 2, nome: 'Entrevista com RH' },
      { ordem: 3, nome: 'Proposta/admissão' },
    ]);
    const { id } = await abrirVaga(p, rh, { titulo: 'Banco', cargoId, tipo: 'banco_talentos' }, o);
    expect(await etapasDaVaga(p, (await lerTabela(p, Vagas)).porId(id)!)).toEqual([{ ordem: 0, nome: 'Questionário' }]);
  });

  it('o coordenador vê só as vagas da própria área; quem não tem nada recebe ErroPermissao', async () => {
    const { p, rh, coord, outra, vagaId } = await cenario();
    expect((await listarVagas(p, rh)).map((v) => v.id)).toContain(vagaId);
    expect((await listarVagas(p, coord)).map((v) => v.id)).toEqual([vagaId]);
    expect(await listarVagas(p, outra)).toEqual([]);
    await expect(listarVagas(p, await como(p, FUNCIONARIO))).rejects.toThrow(ErroPermissao);
    await expect(candidatosDaVaga(p, outra, vagaId, o)).rejects.toThrow(/não encontrada/);
  });
});

describe('pendência do início: candidaturas esperando decisão (#436)', () => {
  it('conta só candidaturas em andamento em vaga aberta, no escopo de quem vê', async () => {
    const { p, rh, coord, outra, sessao, vagaId } = await cenario();
    expect(await candidaturasEsperandoDecisao(p, rh)).toBe(0);
    await candidatar(p, sessao(1), vagaId, AGORA);
    await candidatar(p, sessao(2), vagaId, AGORA);
    expect(await candidaturasEsperandoDecisao(p, rh)).toBe(2);
    expect(await candidaturasEsperandoDecisao(p, await como(p, DIRETORIA))).toBe(2);
    expect(await candidaturasEsperandoDecisao(p, coord)).toBe(2);
    expect(await candidaturasEsperandoDecisao(p, outra)).toBe(0);
    await expect(candidaturasEsperandoDecisao(p, await como(p, FUNCIONARIO))).rejects.toThrow(ErroPermissao);
    await encerrarVaga(p, rh, vagaId, (await listarVagas(p, rh)).find((v) => v.id === vagaId)!.versao, o);
    expect(await candidaturasEsperandoDecisao(p, rh)).toBe(0);
  });

  it('banco de talentos aberto não entra na conta (#442)', async () => {
    const { p, rh, coord, sessao, cargoId, vagaId } = await cenario();
    const { id: bancoId } = await abrirVaga(p, rh, { titulo: 'Banco de talentos', cargoId, tipo: 'banco_talentos' }, o);
    await candidatar(p, sessao(1), bancoId, AGORA);
    expect(await candidaturasEsperandoDecisao(p, rh)).toBe(0);
    await candidatar(p, sessao(2), vagaId, AGORA);
    await candidatar(p, sessao(2), bancoId, AGORA);
    expect(await candidaturasEsperandoDecisao(p, rh)).toBe(1);
    expect(await candidaturasEsperandoDecisao(p, coord)).toBe(1);
  });
});

describe('candidatura (lado do candidato)', () => {
  it('visitante vê só vagas abertas; candidatura é única por candidato e vaga', async () => {
    const { p, sessao, vagaId, rh } = await cenario();
    expect((await vagasAbertas(p)).map((v) => v.id)).toEqual([vagaId]);
    await candidatar(p, sessao(1), vagaId, AGORA);
    await expect(candidatar(p, sessao(1), vagaId, AGORA)).rejects.toThrow(/já se candidatou/);
    await candidatar(p, sessao(2), vagaId, AGORA);
    const v = (await lerTabela(p, Vagas)).porId(vagaId)!;
    await encerrarVaga(p, rh, vagaId, v.versao, o);
    expect(await vagasAbertas(p)).toEqual([]);
    await expect(candidatar(p, sessao(1), vagaId, AGORA)).rejects.toThrow(/não está mais aberta/);
  });

  it('nasce na etapa "Questionário", com histórico; sem sessão de candidato nada roda', async () => {
    const { p, sessao, vagaId } = await cenario();
    const { id } = await candidatar(p, sessao(1), vagaId, AGORA);
    const c = (await lerTabela(p, Candidaturas)).porId(id)!;
    expect([c.etapa_ordem, c.etapa_nome, c.situacao]).toEqual([0, 'Questionário', 'em_andamento']);
    expect((await lerTabela(p, HistoricoEtapaCandidatura)).todos().filter((h) => h.candidatura_id === id)).toHaveLength(1);
    for (const ruim of [null, undefined, { tipo: 'colaborador', email: RH }, { tipo: 'candidato' }]) {
      await expect(candidatar(p, ruim, vagaId)).rejects.toThrow(ErroAcessoCandidato);
      await expect(minhasCandidaturas(p, ruim)).rejects.toThrow(ErroAcessoCandidato);
      await expect(responderQuestionario(p, ruim, id, [])).rejects.toThrow(ErroAcessoCandidato);
    }
  });

  it('candidato A nunca lê nem responde a candidatura de B', async () => {
    const { p, sessao, vagaId } = await cenario();
    const { id } = await candidatar(p, sessao(1), vagaId, AGORA);
    expect(await minhasCandidaturas(p, sessao(2))).toEqual([]);
    await expect(questionarioDaCandidatura(p, sessao(2), id)).rejects.toThrow(/não encontrada/);
    await expect(responderQuestionario(p, sessao(2), id, [], AGORA)).rejects.toThrow(/não encontrada/);
  });

  it('o questionário traz só texto e escala (nunca o nível do cargo) e vale uma vez, com todas as respostas de 1 a 5', async () => {
    const { p, sessao, vagaId } = await cenario();
    const s = sessao(1);
    const { id } = await candidatar(p, s, vagaId, AGORA);
    expect((await minhasCandidaturas(p, s))[0].questionarioPendente).toBe(true);
    const { perguntas } = await questionarioDaCandidatura(p, s, id);
    expect(perguntas).toHaveLength(2);
    expect(Object.keys(perguntas[0]).sort()).toEqual(['caracteristicaId', 'escalaMax', 'id', 'texto']);
    await expect(responderQuestionario(p, s, id, [{ perguntaId: perguntas[0].id, valor: 3 }], AGORA)).rejects.toThrow(/todas as perguntas/);
    await expect(responderQuestionario(p, s, id, perguntas.map((q) => ({ perguntaId: q.id, valor: 6 })), AGORA)).rejects.toThrow(/todas as perguntas/);
    await responderQuestionario(p, s, id, perguntas.map((q) => ({ perguntaId: q.id, valor: 4 })), AGORA);
    expect((await minhasCandidaturas(p, s))[0].questionarioPendente).toBe(false);
    expect((await questionarioDaCandidatura(p, s, id)).perguntas).toEqual([]);
    await expect(responderQuestionario(p, s, id, perguntas.map((q) => ({ perguntaId: q.id, valor: 4 })), AGORA)).rejects.toThrow(/já respondeu/);
    expect((await lerTabela(p, RespostasFit)).todos()).toHaveLength(2);
  });

  it('a aderência fica guardada só como faixa, por característica, e o candidato não a recebe', async () => {
    const { p, sessao, vagaId } = await cenario();
    const s = sessao(1);
    const { id } = await candidatar(p, s, vagaId, AGORA);
    await respostasDoCargo(p, s, id, 5); // níveis do cargo de exemplo: 5 e 3 → alta e média
    const faixas = (await lerTabela(p, CandidaturasAderencia)).todos().map((a) => a.faixa).sort();
    expect(faixas).toEqual(['alta', 'media']);
    const meus = await minhasCandidaturas(p, s);
    expect(JSON.stringify(meus)).not.toMatch(/faixa|alta|media|baixa|aderencia/i);
  });
});

describe('RH e coordenação acompanham os candidatos', () => {
  async function comUmCandidato() {
    const c = await cenario();
    const s = c.sessao(1);
    const { id } = await candidatar(c.p, s, c.vagaId, AGORA);
    await respostasDoCargo(c.p, s, id, 5);
    return { ...c, s, candidaturaId: id };
  }
  const versaoDe = async (p: Awaited<ReturnType<typeof cenario>>['p'], id: string) => (await lerTabela(p, Candidaturas)).porId(id)!.versao;

  it('a lista mostra a faixa (nunca número) e audita a leitura; nunca vaza senha, token nem código do Drive', async () => {
    const { p, rh, vagaId, candidaturaId } = await comUmCandidato();
    const lista = await candidatosDaVaga(p, rh, vagaId, o);
    expect(lista[0].aderencia.map((a) => a.faixa).sort()).toEqual(['alta', 'media']);
    expect(lista[0].aderencia[0].rotulo).toMatch(/^Aderência/);
    const d = await detalheDaCandidatura(p, rh, candidaturaId, o);
    const texto = JSON.stringify([lista, d]);
    expect(texto).not.toMatch(/senha|hash|token|drive_id/i);
    expect(d.email).toBe('candidato1@exemplo.invalid');
    expect(d.curriculo?.cidade).toBe('Cidade de exemplo');
    const auditoria = (await lerTabela(p, RegistrosAuditoria)).todos().filter((r) => r.acao === 'leitura' && r.entidade === 'Candidaturas');
    expect(auditoria.length).toBeGreaterThanOrEqual(2);
    expect(auditoria.every((r) => !/exemplo|Candidato/.test(r.detalhes ?? ''))).toBe(true);
  });

  it('o coordenador da área vê e avança; o de outra área não vê nem avança; o e-mail não vai para a coordenação', async () => {
    const { p, coord, outra, vagaId, candidaturaId } = await comUmCandidato();
    expect((await candidatosDaVaga(p, coord, vagaId, o)).map((c) => c.nome)).toEqual(['Candidato 1']);
    const d = await detalheDaCandidatura(p, coord, candidaturaId, o);
    expect(d.email).toBeNull();
    expect(d.podeAvancar).toBe(true);
    await expect(candidatosDaVaga(p, outra, vagaId, o)).rejects.toThrow(/não encontrada/);
    await expect(detalheDaCandidatura(p, outra, candidaturaId, o)).rejects.toThrow(/não encontrada/);
    await expect(avancarEtapa(p, outra, candidaturaId, 1, {}, o)).rejects.toThrow(/não encontrada/);
    await avancarEtapa(p, coord, candidaturaId, await versaoDe(p, candidaturaId), {}, o);
  });

  it('avançar e voltar gravam histórico (fecha a etapa, abre a nova) e auditam sem valores', async () => {
    const { p, rh, candidaturaId } = await comUmCandidato();
    await avancarEtapa(p, rh, candidaturaId, await versaoDe(p, candidaturaId), {}, { agora: new Date('2026-12-06T10:00:00Z') });
    await avancarEtapa(p, rh, candidaturaId, await versaoDe(p, candidaturaId), { motivo: 'Boa conversa' }, { agora: new Date('2026-12-07T10:00:00Z') });
    await voltarEtapa(p, rh, candidaturaId, await versaoDe(p, candidaturaId), {}, { agora: new Date('2026-12-08T10:00:00Z') });
    const c = (await lerTabela(p, Candidaturas)).porId(candidaturaId)!;
    expect([c.etapa_ordem, c.etapa_nome]).toEqual([1, 'Triagem de currículo']);
    const h = (await lerTabela(p, HistoricoEtapaCandidatura)).todos().filter((x) => x.candidatura_id === candidaturaId);
    expect(h.map((x) => x.etapa_nome)).toEqual(['Questionário', 'Triagem de currículo', 'Entrevista com RH', 'Triagem de currículo']);
    expect(h.filter((x) => !x.saiu_em)).toHaveLength(1);
    expect(h[0].saiu_em).toBe('2026-12-06T10:00:00.000Z');
    const aud = (await lerTabela(p, RegistrosAuditoria)).todos().filter((r) => r.acao === 'alteracao' && r.entidade === 'Candidaturas');
    expect(aud.every((r) => /colunas/.test(r.detalhes ?? '') && !/Entrevista/.test(r.detalhes ?? ''))).toBe(true);
  });

  it('não avança do questionário sem resposta; não volta da primeira etapa nem avança da última', async () => {
    const c = await cenario();
    const { id } = await candidatar(c.p, c.sessao(2), c.vagaId, AGORA);
    await expect(avancarEtapa(c.p, c.rh, id, 1, {}, o)).rejects.toThrow(/não respondeu o questionário/);
    await expect(voltarEtapa(c.p, c.rh, id, 1, {}, o)).rejects.toThrow(/primeira etapa/);
    await respostasDoCargo(c.p, c.sessao(2), id, 3);
    for (let i = 0; i < 3; i++) await avancarEtapa(c.p, c.rh, id, await versaoDe(c.p, id), {}, o);
    await expect(avancarEtapa(c.p, c.rh, id, await versaoDe(c.p, id), {}, o)).rejects.toThrow(/última etapa/);
  });

  it('aprovar ou não seguir encerra a candidatura com motivo; depois disso ela não muda mais', async () => {
    const { p, rh, candidaturaId } = await comUmCandidato();
    await expect(decidirCandidatura(p, rh, candidaturaId, await versaoDe(p, candidaturaId), 'reprovado', {}, o)).rejects.toThrow(/depois do questionário/);
    await avancarEtapa(p, rh, candidaturaId, await versaoDe(p, candidaturaId), {}, o);
    await decidirCandidatura(p, rh, candidaturaId, await versaoDe(p, candidaturaId), 'reprovado', { motivo: 'Perfil diferente do da vaga' }, o);
    expect((await lerTabela(p, Candidaturas)).porId(candidaturaId)!.situacao).toBe('reprovado');
    const h = (await lerTabela(p, HistoricoEtapaCandidatura)).todos().filter((x) => x.candidatura_id === candidaturaId).at(-1)!;
    expect([h.motivo, !!h.saiu_em]).toEqual(['Perfil diferente do da vaga', true]);
    await expect(avancarEtapa(p, rh, candidaturaId, await versaoDe(p, candidaturaId), {}, o)).rejects.toThrow(/já foi encerrada/);
  });

  it('duas pessoas movendo com a mesma versão: só uma vale', async () => {
    const { p, rh, coord, candidaturaId } = await comUmCandidato();
    const v = await versaoDe(p, candidaturaId);
    await avancarEtapa(p, rh, candidaturaId, v, {}, o);
    await expect(avancarEtapa(p, coord, candidaturaId, v, {}, o)).rejects.toThrow();
  });

  it('encerrar a vaga marca as candidaturas em andamento como "desistiu" com o motivo, sem apagar nada', async () => {
    const { p, rh, vagaId, candidaturaId, sessao } = await comUmCandidato();
    await avancarEtapa(p, rh, candidaturaId, await versaoDe(p, candidaturaId), {}, o);
    const { id: segunda } = await candidatar(p, sessao(2), vagaId, AGORA);
    await decidirCandidatura(p, rh, candidaturaId, await versaoDe(p, candidaturaId), 'aprovado', {}, o);
    const v = (await lerTabela(p, Vagas)).porId(vagaId)!;
    const r = await encerrarVaga(p, rh, vagaId, v.versao, { agora: new Date('2026-12-09T10:00:00Z') });
    expect(r.candidaturasEncerradas).toBe(1);
    const todas = (await lerTabela(p, Candidaturas)).todos();
    expect(todas).toHaveLength(2);
    expect(todas.find((c) => c.id === candidaturaId)!.situacao).toBe('aprovado');
    expect(todas.find((c) => c.id === segunda)!.situacao).toBe('desistiu');
    const h = (await lerTabela(p, HistoricoEtapaCandidatura)).todos().find((x) => x.candidatura_id === segunda)!;
    expect([h.motivo, h.saiu_em]).toEqual(['Vaga encerrada', '2026-12-09T10:00:00.000Z']);
    expect((await minhasCandidaturas(p, sessao(2)))[0].situacaoRotulo).toBe('Encerrada');
    await expect(encerrarVaga(p, rh, vagaId, v.versao + 1, o)).rejects.toThrow(/já está encerrada/);
  });

  it('sem "avançar" não se move candidatura, mesmo vendo (ver_todas sozinho)', async () => {
    const { p, candidaturaId } = await comUmCandidato();
    const adm = await como(p, ADMIN);
    await expect(avancarEtapa(p, adm, candidaturaId, 1, {}, o)).rejects.toThrow(/não encontrada/);
  });

  it('candidatura ao banco de talentos fica só no questionário e a aderência fica para consulta do RH', async () => {
    const { p, rh, cargoId, sessao } = await cenario();
    const { id: bancoId } = await abrirVaga(p, rh, { titulo: 'Banco de talentos', cargoId, tipo: 'banco_talentos' }, o);
    const { id } = await candidatar(p, sessao(1), bancoId, AGORA);
    await respostasDoCargo(p, sessao(1), id, 2);
    const lista = await candidatosDaVaga(p, rh, bancoId, o);
    expect(lista[0].aderencia).toHaveLength(2);
    await expect(avancarEtapa(p, rh, id, await versaoDe(p, id), {}, o)).rejects.toThrow(/banco de talentos/);
    expect((await candidatosDaVaga(p, await como(p, COORDENACAO), bancoId, o).catch(() => 'sem acesso'))).toBe('sem acesso');
  });
});
