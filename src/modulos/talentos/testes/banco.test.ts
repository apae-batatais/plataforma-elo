import { describe, expect, it } from 'vitest';
import { assinarSessao, lerSessao, tipoDaSessao } from '@/nucleo/sessao/token';
import { abrir } from './apoio';
import { TABELAS_TALENTOS } from '../dados/tabelas';

describe('Talentos no banco', () => {
  it('as seis tabelas existem no schema "talentos"', async () => {
    const { banco } = await abrir();
    const t = await banco.consultar<{ tabela: string }>("SELECT table_name AS tabela FROM information_schema.tables WHERE table_schema = 'talentos'");
    expect(t.map((x) => x.tabela).sort()).toEqual(['arquivos_curriculo', 'candidatos', 'curriculos', 'experiencias', 'formacoes', 'tokens_candidato']);
  });

  it('o papel da aplicação não consegue apagar em nenhuma tabela do Talentos', async () => {
    const { banco } = await abrir();
    for (const t of ['arquivos_curriculo', 'candidatos', 'curriculos', 'experiencias', 'formacoes', 'tokens_candidato']) {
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
      const tabela = `talentos.${def.aba === 'TokensCandidato' ? 'tokens_candidato' : def.aba === 'ArquivosCurriculo' ? 'arquivos_curriculo' : def.aba.toLowerCase()}`;
      const c = await banco.consultar<{ coluna: string; d: string | null }>(
        `SELECT a.attname AS coluna, col_description(a.attrelid, a.attnum) AS d FROM pg_attribute a WHERE a.attrelid = '${tabela}'::regclass AND a.attnum > 0 AND NOT a.attisdropped`,
      );
      const noBanco = Object.fromEntries(c.filter((x) => x.d).map((x) => [x.coluna, x.d!.replace('sigilo: ', '')]));
      expect(noBanco, def.aba).toEqual(def.sigilo ?? {});
    }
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
