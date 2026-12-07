import { deflateRawSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import { AgenteAnthropic } from '../agente/anthropic';
import { AgenteMemoria, dataDoAgente, sanearRascunho } from '../agente/contrato';
import { textoDoDocx } from '../agente/documento';
import { AVISO_FALHA, LIMITE_DIARIO_DO_AGENTE, organizarComAgente, usosRestantes } from '../aplicacao/agente';
import { lerMeuCurriculo } from '../aplicacao/curriculo';
import { ErroAcessoCandidato, ErroTalentos, MIME_DO_ARQUIVO } from '../dominio/regras';
import { abrir, AGORA, candidatoConfirmado } from './apoio';

const texto = 'Trabalhei três anos como auxiliar. Meu telefone é (16) 91234-5678.';

/** Monta um .docx mínimo (zip com um arquivo só). */
function docx(xml: string): Uint8Array {
  const nome = Buffer.from('word/document.xml');
  const comp = deflateRawSync(Buffer.from(xml));
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(comp.length, 18); local.writeUInt32LE(xml.length, 22); local.writeUInt16LE(nome.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(8, 10); central.writeUInt32LE(comp.length, 20); central.writeUInt32LE(xml.length, 24); central.writeUInt16LE(nome.length, 28); central.writeUInt32LE(0, 42);
  const inicioCentral = local.length + nome.length + comp.length;
  const fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0); fim.writeUInt16LE(1, 8); fim.writeUInt16LE(1, 10); fim.writeUInt32LE(central.length + nome.length, 12); fim.writeUInt32LE(inicioCentral, 16);
  return Buffer.concat([local, nome, comp, central, nome, fim]);
}

describe('Agente de preenchimento (T4)', () => {
  it('devolve um rascunho e não grava nada no currículo', async () => {
    const a = await abrir();
    const c = await candidatoConfirmado(a);
    const agente = new AgenteMemoria();
    const r = await organizarComAgente(a.p, c.sessao, agente, { texto }, AGORA);
    expect(r).toMatchObject({ ok: true, restantes: LIMITE_DIARIO_DO_AGENTE - 1 });
    if (r.ok) expect(r.rascunho.telefone).toBe('(16) 91234-5678');
    const m = await lerMeuCurriculo(a.p, c.sessao);
    expect(m.curriculo).toBeNull();
    expect(m.formacoes).toHaveLength(0);
  });

  it('só texto livre chega ao agente: nada de dado da conta', async () => {
    const a = await abrir();
    const c = await candidatoConfirmado(a);
    const agente = new AgenteMemoria();
    await organizarComAgente(a.p, c.sessao, agente, { texto }, AGORA);
    expect(agente.chamadas).toEqual([{ texto }]);
    expect(JSON.stringify(agente.chamadas)).not.toContain(c.email);
  });

  it('limita a 10 usos por dia e volta no dia seguinte (dia de Brasília)', async () => {
    const a = await abrir();
    const c = await candidatoConfirmado(a);
    const agente = new AgenteMemoria();
    for (let i = 0; i < LIMITE_DIARIO_DO_AGENTE; i++) await organizarComAgente(a.p, c.sessao, agente, { texto }, AGORA);
    expect(await usosRestantes(a.p, c.sessao, AGORA)).toBe(0);
    await expect(organizarComAgente(a.p, c.sessao, agente, { texto }, AGORA)).rejects.toThrow(/10 vezes/);
    expect(agente.chamadas).toHaveLength(10);
    const amanha = new Date(AGORA.getTime() + 24 * 3600_000);
    expect(await usosRestantes(a.p, c.sessao, amanha)).toBe(10);
  });

  it('o limite é de cada candidato', async () => {
    const a = await abrir();
    const x = await candidatoConfirmado(a, 'candidato1@exemplo.invalid');
    const y = await candidatoConfirmado(a, 'candidato2@exemplo.invalid');
    await organizarComAgente(a.p, x.sessao, new AgenteMemoria(), { texto }, AGORA);
    expect(await usosRestantes(a.p, y.sessao, AGORA)).toBe(10);
    expect(await usosRestantes(a.p, x.sessao, AGORA)).toBe(9);
  });

  it('falha do serviço: aviso amigável, o uso conta e o cadastro nunca trava', async () => {
    const a = await abrir();
    const c = await candidatoConfirmado(a);
    const agente = new AgenteMemoria();
    agente.falhar = true;
    const r = await organizarComAgente(a.p, c.sessao, agente, { texto }, AGORA);
    expect(r).toEqual({ ok: false, aviso: AVISO_FALHA, restantes: 9 });
  });

  it('recusa sessão que não é de candidato, agente desligado, texto curto e arquivo inválido', async () => {
    const a = await abrir();
    const c = await candidatoConfirmado(a);
    const agente = new AgenteMemoria();
    await expect(organizarComAgente(a.p, { tipo: 'colaborador' }, agente, { texto }, AGORA)).rejects.toBeInstanceOf(ErroAcessoCandidato);
    await expect(organizarComAgente(a.p, c.sessao, null, { texto }, AGORA)).rejects.toThrow(/não está ativo/);
    await expect(organizarComAgente(a.p, c.sessao, agente, { texto: 'oi' }, AGORA)).rejects.toBeInstanceOf(ErroTalentos);
    await expect(organizarComAgente(a.p, c.sessao, agente, { arquivo: { mime: 'image/png', dados: new Uint8Array(10) } }, AGORA)).rejects.toThrow(/PDF ou Word/);
    await expect(organizarComAgente(a.p, c.sessao, agente, { arquivo: { mime: MIME_DO_ARQUIVO.doc, dados: new Uint8Array(10) } }, AGORA)).rejects.toThrow(/\.docx ou PDF/);
    expect(agente.chamadas).toHaveLength(0);
    expect(await usosRestantes(a.p, c.sessao, AGORA)).toBe(10);
  });

  it('lê currículo enviado em PDF e em Word', async () => {
    const a = await abrir();
    const c = await candidatoConfirmado(a);
    const agente = new AgenteMemoria();
    const r = await organizarComAgente(a.p, c.sessao, agente, { arquivo: { mime: MIME_DO_ARQUIVO.pdf, dados: new Uint8Array([1, 2, 3]) } }, AGORA);
    expect(r.ok && r.rascunho.formacoes).toHaveLength(1);
    const w = await organizarComAgente(a.p, c.sessao, agente, { arquivo: { mime: MIME_DO_ARQUIVO.docx, dados: docx('<w:p/>') } }, AGORA);
    expect(w.ok).toBe(true);
  });
});

describe('Saneamento da resposta do serviço', () => {
  it('só deixa passar o que o formulário aceita', () => {
    const r = sanearRascunho({
      resumo: 'x'.repeat(5000),
      formacoes: [{ curso: 'Curso', nivel: 'invalido', situacao: 'cursando', inicio: '2020', fim: 'ontem' }, { curso: '' }],
      experiencias: [{ empresa: 'Empresa', inicio: '2021-05', extra: 'ignorado' }, { atividades: 'sem empresa nem cargo' }],
      cpf: '000',
    });
    expect(r.resumo).toHaveLength(2000);
    expect(r.formacoes).toEqual([{ curso: 'Curso', instituicao_ensino: '', nivel: 'graduacao', situacao: 'cursando', inicio: '2020-01-01', fim: null }]);
    expect(r.experiencias).toEqual([{ empresa: 'Empresa', cargo: '', atividades: '', inicio: '2021-05-01', fim: null }]);
    expect(JSON.stringify(r)).not.toContain('cpf');
    expect(sanearRascunho(null).formacoes).toEqual([]);
  });
  it('datas', () => {
    expect(dataDoAgente('2020-13-01')).toBeNull();
    expect(dataDoAgente('2020-02-30')).toBeNull();
    expect(dataDoAgente(5)).toBeNull();
  });
});

describe('Leitura de Word', () => {
  it('extrai o texto dos parágrafos', async () => {
    const t = await textoDoDocx(docx('<w:document><w:p><w:r><w:t>Olá &amp; bem-vindo</w:t></w:r></w:p><w:p><w:r><w:t>Segunda linha</w:t></w:r></w:p></w:document>'));
    expect(t).toBe('Olá & bem-vindo\nSegunda linha');
  });
  it('arquivo que não é Word dá erro claro', async () => {
    await expect(textoDoDocx(new Uint8Array([1, 2, 3, 4]))).rejects.toThrow(/arquivo Word/);
  });
});

describe('Serviço de IA (Anthropic)', () => {
  const resposta = (corpo: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(corpo), { status }));
  it('chama a API com a chave e sanea a resposta', async () => {
    const buscar = resposta({ content: [{ type: 'tool_use', name: 'preencher_curriculo', input: { resumo: 'Resumo', formacoes: [], experiencias: [] } }] });
    const r = await new AgenteAnthropic('chave-de-teste', undefined, buscar as never).organizar({ texto });
    expect(r.resumo).toBe('Resumo');
    const [, init] = buscar.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>)['x-api-key']).toBe('chave-de-teste');
    expect(String(init.body)).toContain(texto);
  });
  it('PDF vai como documento; erro do serviço vira ErroAgente sem repetir o corpo', async () => {
    const buscar = resposta({ error: { message: 'conteúdo secreto' } }, 500);
    const ag = new AgenteAnthropic('k', undefined, buscar as never);
    await expect(ag.organizar({ arquivo: { tipo: 'pdf', dados: new Uint8Array([1]) } })).rejects.toThrow(/respondeu 500/);
    expect(String((buscar.mock.calls[0] as unknown as [string, RequestInit])[1].body)).toContain('"type":"document"');
    await expect(ag.organizar({ texto })).rejects.not.toThrow(/secreto/);
  });
  it('resposta sem a ferramenta é falha', async () => {
    const ag = new AgenteAnthropic('k', undefined, resposta({ content: [{ type: 'text' }] }) as never);
    await expect(ag.organizar({ texto })).rejects.toThrow(/não devolveu/);
  });
});
