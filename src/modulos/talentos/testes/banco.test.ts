import { describe, expect, it } from 'vitest';
import { assinarSessao, lerSessao, tipoDaSessao } from '@/nucleo/sessao/token';
import { abrir } from './apoio';
import { TABELAS_TALENTOS } from '../dados/tabelas';

const TODAS = [
  'arquivos_curriculo', 'candidatos', 'candidaturas', 'candidaturas_aderencia', 'caracteristicas', 'caracteristicas_cargo', 'cargos', 'curriculos', 'divulgacao', 'divulgacao_imagens', 'etapas_do_modelo',
  'experiencias', 'formacoes', 'historico_etapa_candidatura', 'modelos_etapas', 'perguntas_fit', 'respostas_fit', 'tokens_candidato', 'vagas',
];

describe('Talentos no banco', () => {
  it('as dezenove tabelas existem no schema "talentos"', async () => {
    const { banco } = await abrir();
    const t = await banco.consultar<{ tabela: string }>("SELECT table_name AS tabela FROM information_schema.tables WHERE table_schema = 'talentos'");
    expect(t.map((x) => x.tabela).sort()).toEqual(TODAS);
  });

  it('o papel da aplicação não consegue apagar em nenhuma tabela do Talentos', async () => {
    const { banco } = await abrir();
    for (const t of TODAS) {
      await expect(banco.consultar(`DELETE FROM talentos.${t}`)).rejects.toThrow();
    }
  });

  it('nenhuma chave estrangeira liga o Talentos ao Núcleo', async () => {
    const { banco } = await abrir();
    const f = await banco.consultar<{ de: string }>(
      `SELECT n.nspname AS de FROM pg_constraint c JOIN pg_class r ON r.oid = c.confrelid JOIN pg_namespace n ON n.oid = r.relnamespace WHERE c.contype = 'f' AND c.conrelid::regclass::text LIKE 'talentos.%'`,
    );
    expect(f.every((x) => x.de === 'talentos')).toBe(true);
  });

  it('todo sigilo declarado no código está comentado na coluna do banco (e vice-versa)', async () => {
    const { banco } = await abrir();
    for (const def of TABELAS_TALENTOS) {
      const tabela = `talentos.${def.tabela.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()}`;
      const c = await banco.consultar<{ coluna: string; d: string | null }>(
        `SELECT a.attname AS coluna, col_description(a.attrelid, a.attnum) AS d FROM pg_attribute a WHERE a.attrelid = '${tabela}'::regclass AND a.attnum > 0 AND NOT a.attisdropped`,
      );
      const noBanco = Object.fromEntries(c.filter((x) => x.d).map((x) => [x.coluna, x.d!.replace('sigilo: ', '')]));
      expect(noBanco, def.tabela).toEqual(def.sigilo ?? {});
    }
  });

  it('T2: a escala é fixa em 5, o nível esperado vai de 1 a 5 e cada característica entra uma vez por cargo', async () => {
    const { banco } = await abrir();
    const cols = 'id, versao, ativo, criado_em, criado_por, atualizado_em, atualizado_por';
    await banco.consultar(`INSERT INTO talentos.cargos (${cols}, nome) VALUES ('c1', 1, true, now(), 'a', now(), 'a', 'Cargo')`);
    await banco.consultar(`INSERT INTO talentos.caracteristicas (${cols}, nome) VALUES ('k1', 1, true, now(), 'a', now(), 'a', 'Car')`);
    const ligar = (id: string, nivel: number) => banco.consultar(`INSERT INTO talentos.caracteristicas_cargo (${cols}, cargo_id, caracteristica_id, nivel_esperado) VALUES ('${id}', 1, true, now(), 'a', now(), 'a', 'c1', 'k1', ${nivel})`);
    await expect(ligar('l0', 0)).rejects.toThrow();
    await expect(ligar('l6', 6)).rejects.toThrow();
    await ligar('l1', 3);
    await expect(ligar('l2', 4)).rejects.toThrow();
    const pergunta = (id: string, escala: number) => banco.consultar(`INSERT INTO talentos.perguntas_fit (${cols}, caracteristica_id, texto, escala_max) VALUES ('${id}', 1, true, now(), 'a', now(), 'a', 'k1', 'P', ${escala})`);
    await expect(pergunta('p1', 7)).rejects.toThrow();
    await pergunta('p2', 5);
  });

  it('a senha e o e-mail do candidato são sigilo sensível', async () => {
    const { banco } = await abrir();
    const c = await banco.consultar<{ d: string }>(`SELECT col_description('talentos.candidatos'::regclass, a.attnum) AS d FROM pg_attribute a WHERE a.attrelid = 'talentos.candidatos'::regclass AND a.attname IN ('email','senha_hash')`);
    expect(c.map((x) => x.d)).toEqual(['sigilo: sensivel', 'sigilo: sensivel']);
  });
});

describe('sessão do candidato', () => {
  const segredo = 'segredo-de-teste-com-mais-de-32-caracteres!!';
  it('leva o tipo; sessão sem tipo vale como colaborador', async () => {
    const c = (await lerSessao(segredo, await assinarSessao(segredo, 'id-1', 'Candidato 1', 'inst', 'candidato')))!;
    expect(c).toMatchObject({ tipo: 'candidato', instituicao: 'inst' });
    expect(tipoDaSessao(c)).toBe('candidato');
    const colab = (await lerSessao(segredo, await assinarSessao(segredo, 'a@exemplo.local', 'Ana', 'inst')))!;
    expect(tipoDaSessao(colab)).toBe('colaborador');
  });
});
