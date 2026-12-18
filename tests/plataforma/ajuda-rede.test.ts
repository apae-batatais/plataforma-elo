import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MENSAGEM_SUPERADMIN, MENSAGENS_DO_EMAIL_DE_TESTE, assuntoDaRede } from '@/app/(elo)/ajuda/assunto-rede';
import { autorizadorTotal, calcularPode, montarAssuntos, textoPara } from '@/app/(elo)/ajuda/assuntos';

const instituicao = { nome: 'Instituição' };
const html = () => renderToStaticMarkup(createElement('div', null, assuntoDaRede().conteudo));
const lerFonte = (c: string) => readFileSync(c, 'utf8');

describe('Manual da área da Rede (#383)', () => {
  it('regra 1: o assunto está no manual completo, "Para: Administração da rede", e não na Ajuda de instituição', () => {
    const manual = montarAssuntos({ pode: calcularPode(autorizadorTotal(), true), instituicao, encarregado: null, incluirRede: true });
    const a = manual.find((s) => s.id === 'rede')!;
    expect(a.somenteRede).toBe(true);
    expect(textoPara(a)).toBe('Administração da rede');
    const ajuda = montarAssuntos({ pode: calcularPode(autorizadorTotal()), instituicao, encarregado: null });
    expect(ajuda.map((s) => s.id)).not.toContain('rede');
  });

  it('regra 3: o texto cita cada ação da tela da Rede, e o rótulo ainda existe na tela', () => {
    const tela = lerFonte('src/app/(rede)/rede/page.tsx');
    const texto = html();
    for (const rotulo of ['Criar banco', 'Atualizar banco', 'Aplicar atualização', 'Aplicar atualização em todas', 'Conferir', 'E-mail de teste']) {
      expect(texto, rotulo).toContain(rotulo);
      expect(tela, rotulo).toContain(rotulo);
    }
  });

  it('regra 4: cada mensagem de erro do e-mail de envio tem linha na tabela', () => {
    const fontes = lerFonte('src/nucleo/email/email.ts') + lerFonte('src/nucleo/rede/rede.ts');
    const trechos = [
      'Esta instituição ainda não tem o e-mail de envio.',
      'O e-mail de envio precisa ser do domínio da instituição',
      'O Google não autorizou o Elo a enviar em nome do e-mail de envio.',
      'A Gmail API não está ativada no projeto do Google Cloud da conta de serviço.',
      'O Gmail recusou o envio (',
      'Limite diário de envios do Gmail atingido.',
      'O Gmail recusou a mensagem (400)',
    ];
    for (const t of trechos) expect(fontes, t).toContain(t);
    expect(MENSAGENS_DO_EMAIL_DE_TESTE).toHaveLength(trechos.length);
    for (const t of trechos) {
      const base = t.replace(/ \($/, '');
      expect(MENSAGENS_DO_EMAIL_DE_TESTE.some((l) => l.mensagem.startsWith(base.replace(/\.$/, ''))), t).toBe(true);
    }
  });

  it('regra 5: a mensagem-modelo só tem os quatro campos entre colchetes e nenhum nome real', () => {
    const m = MENSAGEM_SUPERADMIN;
    const t = [m.assunto, ...m.paragrafos, ...m.delegacao, m.endereco, ...m.fim].join('\n');
    const campos = new Set(t.match(/\[[^\]]+\]/g));
    expect([...campos].sort()).toEqual(
      ['[nao-responda@dominio-da-instituicao]', '[nome]', '[número informado pela administração do Elo]', '[seu nome]'].sort(),
    );
    expect(html()).toContain('Copiar mensagem');
  });

  it('regra 7: o manual diz que o endereço precisa ser usuário, não grupo', () => {
    expect(html()).toMatch(/usuário \(não grupo\)/);
  });

  it('regra 6: a página da Rede usa o mesmo assunto e manda quem não é administrador para a entrada', () => {
    const f = lerFonte('src/app/(rede)/rede/ajuda/page.tsx');
    expect(f).toContain('assuntoDaRede()');
    expect(f).toContain("redirect('/rede/entrar')");
    expect(lerFonte('src/app/(elo)/ajuda/manual/page.tsx')).toContain('incluirRede: true');
  });
});
