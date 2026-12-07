# Roteiro: banco da rede (Operadora) e virada para o banco

Passo a passo para ligar o banco Postgres da rede (ADR-042) e passar as instituições do Google
Planilhas para o banco. Tudo é feito pelo navegador (ADR-010). Ninguém mostra, grava ou envia o
valor de uma chave: este roteiro só cita nomes.

O banco de cada **instituição** é criado sozinho pelo botão "Criar banco" da área da rede. O banco
da **rede** é criado uma vez, à mão, por este roteiro.

## Como o Elo usa o banco da rede

| Variável na Netlify | Usuário do banco | Para quê |
| --- | --- | --- |
| `BANCO_REDE_URL` | `elo_app` | Uso do dia a dia: lê, inclui e altera; não apaga (regra 6) |
| `BANCO_REDE_MIGRACAO_URL` | dono do projeto | Só para montar e atualizar as tabelas da rede (migrações) |

Na primeira abertura da área da rede depois da publicação, o Elo monta as tabelas sozinho
(`src/nucleo/banco/migracoes-rede/`) com a conexão do dono e passa a usar a do `elo_app`.

## Etapa 1: chave das credenciais

1. No gerenciador de senhas, gere uma senha com no mínimo 32 caracteres e guarde-a.
2. Na Netlify (Site configuration → Environment variables), crie `ELO_CHAVE_CREDENCIAIS` com
   esse valor. Nunca troque depois: o que foi cifrado com ela fica ilegível.

## Etapa 2: banco da rede

A `NEON_API_KEY` precisa ser **chave da organização** do Neon (configurações da organização → API
keys). Com chave pessoal, "Criar banco" falha com "O Neon recusou o pedido (400)" (aprendido em
07/12/2026).

1. No Neon, na mesma conta da `NEON_API_KEY`, crie o projeto `elo-rede`, região AWS São Paulo
   (`sa-east-1`).
2. No gerenciador de senhas, gere a senha do `elo_app`: 32 caracteres, **só letras e números**.
3. No SQL Editor do projeto, rode (com a senha no lugar de `SENHA`, entre aspas simples):
   `CREATE ROLE elo_app LOGIN PASSWORD 'SENHA';`
   O usuário é criado por comando, e não pela tela de usuários do Neon, para não receber
   permissões além das que a migração dá (sem apagar).
4. Em Connect, copie o endereço do dono (banco `neondb`) e crie na Netlify
   `BANCO_REDE_MIGRACAO_URL`.
5. Copie o mesmo endereço, troque o trecho entre `postgresql://` e `@` por `elo_app:SENHA` e crie
   `BANCO_REDE_URL`.
6. Depois da publicação, abra a área da rede → Instituições: a tela abre e as tabelas são montadas.

Enquanto a rede não tem instituição **ativa** cadastrada, o Elo continua usando as instituições
das variáveis: nenhuma sai do ar nesta etapa.

## Etapa 3: banco de cada instituição

Na área da rede → Instituições: cadastrar a instituição, "Criar banco", conferir e ativar.
O detalhe tela a tela entra aqui quando a etapa for feita pela primeira vez.

**A entrega 11 da migração (#303) só entra na `main` depois desta etapa**: com ela, instituição sem
banco não abre.

## Dados das planilhas

Decisão da Diretoria (07/12/2026): não há dados reais em uso, então as instituições começam
vazias no banco. As planilhas ficam intactas no Drive. A cópia de dados das planilhas para o banco
segue fora do escopo (especificação do banco, "Fica de fora").

## Trocar senhas

Ver `.github/chaves.json` (`BANCO_REDE_URL` e `BANCO_REDE_MIGRACAO_URL`).
