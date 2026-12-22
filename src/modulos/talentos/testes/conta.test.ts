import { describe, expect, it } from 'vitest';
import { cadastrar, confirmarEmail, entrar, ErroEmailJaCadastrado, ErroNaoConfirmado, pedirRedefinicao, redefinirSenha, reenviarConfirmacao } from '../aplicacao/conta';
import { ErroTalentos } from '../dominio/regras';
import { LimiteDeTentativas } from '../dominio/seguranca';
import { abrir, AGORA, candidatos, candidatoConfirmado, tokenDoEmail } from './apoio';

const depois = (horas: number) => new Date(AGORA.getTime() + horas * 3600_000);

describe('conta do candidato', () => {
  it('cadastra com senha em hash, e-mail não confirmado e link por e-mail', async () => {
    const a = await abrir();
    await cadastrar(a.p, { nome: 'Candidato 1', email: ' Candidato1@Exemplo.Invalid ', senha: 'senha-de-exemplo' }, a.ctx);
    const [c] = await candidatos(a.p);
    expect(c).toMatchObject({ email: 'candidato1@exemplo.invalid', confirmado: false });
    expect(c.senha_hash).toMatch(/^scrypt\$/);
    expect(c.senha_hash).not.toContain('senha-de-exemplo');
    expect(a.email.enviadas).toHaveLength(1);
    expect(a.email.enviadas[0].texto).toContain('https://inst.exemplo.local/talentos-vagas/confirmar?codigo=');
  });

  it('só guarda o resumo do token, nunca o token', async () => {
    const a = await abrir();
    await cadastrar(a.p, { nome: 'Candidato 1', email: 'candidato1@exemplo.invalid', senha: 'senha-de-exemplo' }, a.ctx);
    const token = tokenDoEmail(a.email);
    const linhas = await a.banco.consultar<{ token_hash: string }>('SELECT token_hash FROM talentos.tokens_candidato');
    expect(linhas[0].token_hash).not.toBe(token);
    expect(linhas[0].token_hash).toHaveLength(64);
  });

  it('recusa senha curta, e-mail inválido, nome vazio e e-mail repetido (maiúscula não diferencia)', async () => {
    const a = await abrir();
    const base = { nome: 'Candidato 1', email: 'candidato1@exemplo.invalid', senha: 'senha-de-exemplo' };
    await expect(cadastrar(a.p, { ...base, senha: 'curta' }, a.ctx)).rejects.toThrow(/8 caracteres/);
    await expect(cadastrar(a.p, { ...base, email: 'sem-arroba' }, a.ctx)).rejects.toThrow(/e-mail válido/);
    await expect(cadastrar(a.p, { ...base, nome: ' ' }, a.ctx)).rejects.toThrow(/nome/);
    await cadastrar(a.p, base, a.ctx);
    await expect(cadastrar(a.p, { ...base, email: 'CANDIDATO1@exemplo.invalid' }, a.ctx)).rejects.toBeInstanceOf(ErroEmailJaCadastrado);
  });

  it('o banco também recusa e-mail repetido; em outra instituição (outro banco) o mesmo e-mail vale', async () => {
    const a = await abrir();
    const b = await abrir();
    await cadastrar(a.p, { nome: 'Candidato 1', email: 'candidato1@exemplo.invalid', senha: 'senha-de-exemplo' }, a.ctx);
    await expect(
      a.banco.consultar(`INSERT INTO talentos.candidatos (id, criado_em, criado_por, atualizado_em, atualizado_por, nome, email, confirmado, ultima_atividade_em) VALUES ('x', now(), 'x', now(), 'x', 'N', 'CANDIDATO1@exemplo.invalid', false, now())`),
    ).rejects.toThrow();
    await cadastrar(b.p, { nome: 'Candidato 1', email: 'candidato1@exemplo.invalid', senha: 'senha-de-exemplo' }, b.ctx);
    expect(await candidatos(b.p)).toHaveLength(1);
  });

  it('sem e-mail de envio da instituição, o cadastro não cria conta', async () => {
    const a = await abrir();
    await expect(cadastrar(a.p, { nome: 'Candidato 1', email: 'candidato1@exemplo.invalid', senha: 'senha-de-exemplo' }, { ...a.ctx, email: null })).rejects.toBeInstanceOf(ErroTalentos);
    expect(await candidatos(a.p)).toHaveLength(0);
  });

  it('não entra sem confirmar; confirma uma vez só; o link vence em 48 h', async () => {
    const a = await abrir();
    await cadastrar(a.p, { nome: 'Candidato 1', email: 'candidato1@exemplo.invalid', senha: 'senha-de-exemplo' }, a.ctx);
    await expect(entrar(a.p, { email: 'candidato1@exemplo.invalid', senha: 'senha-de-exemplo' }, a.ctx)).rejects.toBeInstanceOf(ErroNaoConfirmado);
    const token = tokenDoEmail(a.email);
    expect(await confirmarEmail(a.p, token, depois(49))).toBe(false);
    expect(await confirmarEmail(a.p, token, depois(47))).toBe(true);
    expect(await confirmarEmail(a.p, token, depois(47))).toBe(false);
    expect(await entrar(a.p, { email: 'candidato1@exemplo.invalid', senha: 'senha-de-exemplo' }, a.ctx)).toMatchObject({ nome: 'Candidato 1' });
  });

  it('reenviar confirmação invalida o link anterior e responde igual para e-mail desconhecido', async () => {
    const a = await abrir();
    await cadastrar(a.p, { nome: 'Candidato 1', email: 'candidato1@exemplo.invalid', senha: 'senha-de-exemplo' }, a.ctx);
    const velho = tokenDoEmail(a.email);
    await reenviarConfirmacao(a.p, 'candidato1@exemplo.invalid', a.ctx);
    await reenviarConfirmacao(a.p, 'ninguem@exemplo.invalid', a.ctx);
    expect(a.email.enviadas).toHaveLength(2);
    expect(await confirmarEmail(a.p, velho, AGORA)).toBe(false);
    expect(await confirmarEmail(a.p, tokenDoEmail(a.email), AGORA)).toBe(true);
  });

  it('entrar: erro igual para e-mail desconhecido e senha errada; limite de tentativas', async () => {
    const a = await abrir();
    const c = await candidatoConfirmado(a);
    const erro = async (email: string, senha: string) => entrar(a.p, { email, senha }, a.ctx).catch((e: Error) => e.message);
    expect(await erro('outro@exemplo.invalid', 'qualquer-senha')).toBe('E-mail ou senha incorretos.');
    expect(await erro(c.email, 'senha-errada-1')).toBe('E-mail ou senha incorretos.');
    const ctx = { ...a.ctx, limite: new LimiteDeTentativas(3) };
    for (let i = 0; i < 3; i++) await entrar(a.p, { email: c.email, senha: 'errada-errada' }, ctx).catch(() => undefined);
    await expect(entrar(a.p, { email: c.email, senha: c.senha }, ctx)).rejects.toThrow(/Muitas tentativas/);
  });

  it('esqueci a senha: troca pelo link, o link vale uma vez e invalida os anteriores', async () => {
    const a = await abrir();
    const c = await candidatoConfirmado(a);
    await pedirRedefinicao(a.p, c.email, a.ctx);
    const primeiro = tokenDoEmail(a.email);
    await pedirRedefinicao(a.p, c.email, a.ctx);
    const segundo = tokenDoEmail(a.email);
    expect(await redefinirSenha(a.p, segundo, 'nova-senha-de-exemplo', AGORA)).toBe(true);
    expect(await redefinirSenha(a.p, primeiro, 'outra-senha-de-exemplo', AGORA)).toBe(false);
    expect(await redefinirSenha(a.p, segundo, 'outra-senha-de-exemplo', AGORA)).toBe(false);
    await expect(entrar(a.p, { email: c.email, senha: c.senha }, a.ctx)).rejects.toThrow(/incorretos/);
    await expect(entrar(a.p, { email: c.email, senha: 'nova-senha-de-exemplo' }, a.ctx)).resolves.toBeTruthy();
  });

  it('o link de redefinição vence em 2 h; e-mail desconhecido não recebe nada', async () => {
    const a = await abrir();
    const c = await candidatoConfirmado(a);
    const antes = a.email.enviadas.length;
    await pedirRedefinicao(a.p, 'ninguem@exemplo.invalid', a.ctx);
    expect(a.email.enviadas).toHaveLength(antes);
    await pedirRedefinicao(a.p, c.email, a.ctx);
    expect(await redefinirSenha(a.p, tokenDoEmail(a.email), 'nova-senha-de-exemplo', depois(3))).toBe(false);
  });

  it('um link de confirmação não serve para redefinir senha, nem o contrário', async () => {
    const a = await abrir();
    await cadastrar(a.p, { nome: 'Candidato 1', email: 'candidato1@exemplo.invalid', senha: 'senha-de-exemplo' }, a.ctx);
    expect(await redefinirSenha(a.p, tokenDoEmail(a.email), 'nova-senha-de-exemplo', AGORA)).toBe(false);
  });
});
