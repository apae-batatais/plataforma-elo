# ADR-051 — Imagens públicas da divulgação do Talentos

Situação: proposta (aprovada junto com a especificação da #380)
Data: 16/12/2026

> Nota (#436, ADR-054): o endereço público do Talentos passou de `/talentos` para `/talentos-vagas` (e `/i/<código>/talentos-vagas`); o restante vale como está.

## Contexto

A divulgação pública do Talentos (`/talentos`, proposta #380) mostra um carrossel de imagens da
instituição para quem ainda não tem conta. O ADR-014 diz que **ninguém abre o arquivo pelo Drive**: o
Elo lê o arquivo e entrega só a quem pode ver o registro a que ele pertence, registrando a leitura.
Aqui o público é qualquer pessoa na internet, sem sessão e sem `Autorizador`.

## Decisão

1. As imagens do carrossel continuam guardadas no Drive da instituição, na mesma pasta de arquivos
   da instituição, com o nome começando por "divulgacao-talentos" (o contrato de arquivos tem uma pasta só;
   decisão da Diretoria na conferência da entrega, 19/12/2026). O Drive nunca é aberto ao público e o
   código do arquivo no Drive nunca vai ao navegador.
2. O Elo entrega a imagem por uma rota pública própria, `/talentos/imagem/<id>`, onde `<id>` é o
   identificador da linha em `talentos.divulgacao_imagens` (não o código do Drive). A rota só entrega
   linha **ativa** dessa tabela, só com tipo de imagem (JPEG, PNG ou WebP) e confere o tipo ao ler.
   Qualquer outro id responde "não encontrada". É a única rota do Elo que entrega arquivo sem sessão.
3. Quem cadastra a imagem (permissão `talentos.divulgacao.gerenciar`) é quem decide que ela é pública;
   a tela avisa isso antes do envio. A entrega e a retirada da imagem são auditadas (colunas, nunca
   valores). A leitura pública **não** é auditada (não há quem identificar e seria uma linha por visita).
4. Retirar a imagem do carrossel marca `ativo = FALSE` e a rota passa a responder "não encontrada"
   na hora; o arquivo fica no Drive (regra "nada é apagado").
5. Resposta com `Cache-Control` curto (5 minutos) para a retirada valer logo e a página não pesar.

## Consequências

- Uma exceção deliberada e isolada à regra do ADR-014, restrita a uma tabela e a tipos de imagem.
- Se um dia houver outra necessidade de arquivo público (por exemplo, logotipo da instituição),
  reaproveita-se a mesma rota e a mesma regra de "só linha ativa registrada como pública".
- Risco: imagem com pessoa identificável publicada sem autorização de uso. Mitigação: aviso na tela de
  cadastro e texto alternativo obrigatório; a responsabilidade pelo uso da imagem é da instituição.
