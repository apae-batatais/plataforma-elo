# Módulo Talentos — regras para o agente

Leia antes `especificacao.md` desta pasta, `docs/adr/041-login-publico-de-candidatos.md` e o `CLAUDE.md` da raiz.

- Escopo: `src/modulos/talentos/`, as rotas públicas `src/app/(talentos)/talentos/` (layout próprio, sem a casca de colaborador) e a composição em `src/plataforma/talentos.ts`.
- **Dados no banco (ADR-042), não em planilha.** Migração `src/nucleo/banco/migracoes/0004_talentos.sql` (schema `talentos`; as migrações dos módulos ficam na mesma pasta numerada do Núcleo). As declarações de `dados/tabelas.ts` (esquema e sigilo) são só para o armazenamento do banco; não entram em "Preparar estrutura". O módulo está em `MODULOS_NO_BANCO`. Mudou coluna: migração nova e atualize `TIPOS` em `armazenamento-banco.ts` (data, instante, inteiro, booleano).
- Candidato **não passa pelo `Autorizador`**: toda função de `aplicacao/` do candidato começa com `exigirCandidato(sessao)` e usa o `candidatoId` da sessão, nunca um id do cliente. Caso de uso novo para RH/coordenador fica em arquivo separado (`gestao.ts`, a partir da T2/T3) e usa o `Autorizador`.
- Sessão: cookie próprio `elo_candidato`, `tipo: 'candidato'`, sempre com a instituição. `usuarioLogado` e a sessão da rede recusam sessão de candidato.
- Senha: `scrypt` com sal (`dominio/seguranca.ts`); token só com o resumo SHA-256 guardado. Entrar nunca diz se o e-mail existe. Limite de tentativas por e-mail, em memória.
- Dado pessoal: tudo de `candidatos`, `curriculos`, `formacoes`, `experiencias` e `arquivos_curriculo` (e-mail, senha e tokens são sensíveis). O código do arquivo no Drive nunca vai ao navegador.
- Nada é apagado, com **uma exceção** (ADR-041): a rotina `talentos.retencao` anonimiza candidato sem atividade há 24 meses e apaga o arquivo de currículo no Drive (`arquivos.apagar`), Drive primeiro e banco depois. Item retirado do currículo fica com `ativo = FALSE`.
- Auditoria: gravação registra só colunas; o candidato aparece como `candidato:<id>`.
- Textos de tela sem nome próprio; dados fictícios: "Candidato 1", `candidato1@exemplo.invalid`.
