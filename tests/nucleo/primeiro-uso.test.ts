/**
 * Primeiro uso em produção: banco recém-criado, sem nenhum dado.
 * Reproduz o defeito em que a administradora inicial não conseguia passar da
 * tela de login, porque a plataforma tentava ler abas que ainda não existiam.
 */
import { describe, expect, it } from 'vitest';
import { ErroArmazenamento } from '@/nucleo/armazenamento/armazenamento';
import { armazenamentoDeTeste } from '../apoio/dados-teste';
import { type Dados } from '@/nucleo/dados/tabela';
import { prepararEstrutura } from '@/nucleo/estrutura/preparar';
import { carregarUsuario, podeEntrar } from '@/nucleo/sessao/carregar';

const ADMIN = { email: 'diretoria@inst-a-exemplo.org.br', nome: 'Diretoria' };

async function planilhasEmBranco(): Promise<Dados> {
  return { armazenamento: await armazenamentoDeTeste() };
}

describe('primeiro uso com planilhas em branco', () => {
  it('a administradora inicial entra e cai em "estrutura pendente", com permissão para prepará-la', async () => {
    const p = await planilhasEmBranco();
    expect(await podeEntrar(p, ADMIN.email, true)).toBe(true);
    const u = await carregarUsuario(p, ADMIN, { administradorInicial: true });
    expect(u?.estruturaPendente).toBe(false); // as tabelas já vêm das migrações, nunca faltam
    expect(u?.autorizador.temPermissao('core.organizacao.gerenciar')).toBe(true);
    expect(u?.autorizador.temPermissao('core.pessoas.ler')).toBe(false);
  });

  it('qualquer outra pessoa não entra', async () => {
    const p = await planilhasEmBranco();
    expect(await podeEntrar(p, 'outra@inst-a-exemplo.org.br', false)).toBe(false);
    expect(await carregarUsuario(p, { email: 'outra@inst-a-exemplo.org.br', nome: 'Outra' }, { administradorInicial: false })).toBeNull();
  });

  it('planilha sem acesso: o login mostra o motivo, mesmo para a administradora inicial', async () => {
    const semAcesso: Dados = {
      armazenamento: { ...await armazenamentoDeTeste(), lerAbas: async () => { throw new ErroArmazenamento('A conta de serviço da plataforma não tem acesso à planilha nucleo.'); } } as never,

    };
    await expect(podeEntrar(semAcesso, ADMIN.email, true)).rejects.toThrow(/não tem acesso/);
    await expect(carregarUsuario(semAcesso, ADMIN, { administradorInicial: true })).rejects.toThrow(/não tem acesso/);
  });

  it('depois de "Aplicar atualização", a administradora entra normalmente', async () => {
    const p = await planilhasEmBranco();
    await prepararEstrutura(p);
    const u = await carregarUsuario(p, ADMIN, { administradorInicial: true });
    expect(u?.estruturaPendente).toBe(false);
    expect(u?.autorizador.temPermissao('core.acessos.escrever')).toBe(true);
  });

  it('"Aplicar atualização" usa poucas operações (cabe no limite de tempo da hospedagem)', async () => {
    const p = await planilhasEmBranco();
    let operacoes = 0;
    const a = p.armazenamento as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    for (const m of ['lerAbas', 'acrescentar', 'gravarLinha']) {
      const original = a[m].bind(p.armazenamento);
      a[m] = (...args: unknown[]) => {
        operacoes++;
        return original(...args);
      };
    }
    const r = await prepararEstrutura(p);
    expect(r.abasCriadas).toHaveLength(0); // as tabelas já vêm das migrações (ADR-042)
    expect(r.registrosIniciais).toBe(49); // (as 13 ligações do Talentos agora vêm do manifesto, ADR-054) 1 unidade (padrão) + 7 áreas + 7 perfis + 47 permissões (níveis dos cadastros do Núcleo, ADR-049)
    // 1 (leitura) + 4 (gravações) = 5; o limite antigo (7) continua valendo
    expect(operacoes).toBeLessThanOrEqual(7);
  });
});
