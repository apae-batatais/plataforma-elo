import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { instagramAutomaticoLigado } from '@/plataforma/instagram';
import { tarefaDeCredenciais } from '@/plataforma/credenciais';
import { tarefaDePublicacoes, tarefaDeResultadosDoInstagram } from '@/plataforma/publicacoes';
import type { Aplicacao } from '@/plataforma/aplicacao';

describe('Chave da publicação automática no Instagram (ADR-043)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('só o valor 1 liga; ausente ou outro valor = desligado', () => {
    expect(instagramAutomaticoLigado({})).toBe(false);
    expect(instagramAutomaticoLigado({ ELO_INSTAGRAM_AUTOMATICO: '0' })).toBe(false);
    expect(instagramAutomaticoLigado({ ELO_INSTAGRAM_AUTOMATICO: 'true' })).toBe(false);
    expect(instagramAutomaticoLigado({ ELO_INSTAGRAM_AUTOMATICO: '1' })).toBe(true);
    expect(instagramAutomaticoLigado({ ELO_INSTAGRAM_AUTOMATICO: ' 1 ' })).toBe(true);
  });

  it('desligado, as três tarefas da rotina não tocam em nada (nem lêem a planilha)', async () => {
    vi.stubEnv('ELO_INSTAGRAM_AUTOMATICO', '');
    // Se alguma tarefa tentasse usar a aplicação, este objeto lançaria erro.
    const app = new Proxy({}, { get: () => { throw new Error('não deveria acessar a aplicação'); } }) as unknown as Aplicacao;
    const agora = new Date('2026-12-04T06:00:00Z');
    expect(await tarefaDePublicacoes.executar(app, agora)).toEqual({ desligado: 1 });
    expect(await tarefaDeCredenciais.executar(app, agora)).toEqual({ desligado: 1 });
    expect(await tarefaDeResultadosDoInstagram.executar(app, agora)).toEqual({ desligado: 1 });
  });
});
