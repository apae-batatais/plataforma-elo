/**
 * Talentos como app no menu (#436, ADR-054): o manifesto está registrado, as telas saíram de Administração
 * e a porta do candidato mora em `/talentos-vagas`.
 */
import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Autorizador } from '@/nucleo/acesso/autorizador';
import { navegacaoDoUsuario } from '@/plataforma/navegacao';
import { MODULOS } from '@/plataforma/registro-modulos';
import { iconeDoApp } from '@/plataforma/icones-dos-apps';

const com = (...permissoes: string[]) => {
  const set = new Set(permissoes);
  return { permissoes: () => set, temPermissao: (p: string) => set.has(p), temPermissaoAlgumEscopo: (p: string) => set.has(p) } as unknown as Autorizador;
};
const filhos = (aut: Autorizador, opcoes = {}, pendente = false) =>
  navegacaoDoUsuario(aut, pendente, opcoes).find((g) => g.titulo === 'Apps')?.itens.find((i) => i.rotulo === 'Talentos')?.filhos?.map((f) => `${f.rotulo}|${f.href}`);

describe('Talentos no menu Apps', () => {
  it('está registrado, com rota /talentos e ícone', () => {
    expect(MODULOS.find((m) => m.id === 'talentos')?.rota).toBe('/talentos');
    expect(iconeDoApp('talentos')).toBe('vagas');
  });

  it('Departamento Pessoal e Diretoria veem as 4 telas; Coordenação só "Vagas e candidatos"', () => {
    const todas = ['talentos.cargos.gerenciar', 'talentos.modelos_etapas.gerenciar', 'talentos.vagas.gerenciar', 'talentos.candidaturas.ver_todas', 'talentos.candidaturas.avancar', 'talentos.divulgacao.gerenciar'];
    expect(filhos(com(...todas))).toEqual(['Vagas e candidatos|/talentos', 'Cargos|/talentos/cargos', 'Modelos de etapas|/talentos/modelos-etapas', 'Divulgação do Talentos|/talentos/divulgacao']);
    expect(filhos(com('talentos.candidaturas.avancar'))).toEqual(['Vagas e candidatos|/talentos']);
  });

  it('quem tem só uma permissão vê o app e só o item dela', () => {
    expect(filhos(com('talentos.candidaturas.ver_todas'))).toEqual(['Vagas e candidatos|/talentos']);
    expect(filhos(com('talentos.cargos.gerenciar'))).toEqual(['Cargos|/talentos/cargos']);
  });

  it('Funcionário e Leitura não veem; estrutura pendente e app fora do plano também não', () => {
    expect(filhos(com('core.pessoas.ler', 'plataforma.servicos.ver'))).toBeUndefined();
    expect(filhos(com('talentos.cargos.gerenciar'), {}, true)).toBeUndefined();
    expect(filhos(com('talentos.cargos.gerenciar'), { desligados: new Set(['talentos']) })).toBeUndefined();
  });
});

describe('Telas do Talentos fora de Administração', () => {
  it('nenhuma pasta de Administração sobra para cargos, vagas, modelos de etapas ou divulgação', () => {
    const admin = readdirSync('src/app/(elo)/admin');
    for (const pasta of ['cargos', 'vagas', 'modelos-etapas', 'divulgacao']) expect(admin).not.toContain(pasta);
    for (const pasta of ['cargos', 'modelos-etapas', 'divulgacao', 'vagas']) expect(existsSync(`src/app/(elo)/talentos/${pasta}`)).toBe(true);
    expect(existsSync('src/app/(elo)/talentos/page.tsx')).toBe(true);
  });

  it('a porta do candidato mora em /talentos-vagas e não em /talentos', () => {
    expect(existsSync('src/app/(talentos)/talentos-vagas/page.tsx')).toBe(true);
    expect(existsSync('src/app/(talentos)/talentos/page.tsx')).toBe(false);
  });
});
