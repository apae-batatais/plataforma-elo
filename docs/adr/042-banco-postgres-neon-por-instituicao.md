# ADR-042 · Banco Postgres (Neon) por instituição no lugar do Google Planilhas

- Situação: aceita e aplicada (entregas 1 a 11, 12/2026: nenhum dado do Elo mora mais em planilha); decisão 5 (cópia diária) retirada pela Diretoria em 02/12/2026 (opção 2.2); região de São Paulo confirmada; revê a ADR-017 e substitui a ADR-011 só no armazenamento
- Data: 02/12/2026 · Proposta: #303
- Especificação: `docs/especificacao-banco-de-dados.md`

## Contexto

A ADR-017 previa migrar para Postgres perto de 5 clientes. A Diretoria decidiu antecipar
(02/12/2026) por três motivos: o limite do Google (cerca de 300 leituras por minuto) já causou um
erro passageiro; cada entrega nova exige "Preparar estrutura"; e a camada de armazenamento tem
formato de planilha (aba e linha). Na mesma data a Diretoria registrou que o Elo **ainda não está em
uso em produção**: não é preciso transferir dados das planilhas, a estrutura pode ser redesenhada
como banco relacional e a troca pode ser feita de uma vez, sem período de leitura dupla.

Supabase continua descartado (ADR-011: pausa projetos gratuitos parados). Fatos conferidos em
02/12/2026 em neon.com/pricing e neon.com/faqs/free-plan-limits-and-quotas (devem ser conferidos de
novo na criação da conta): plano gratuito com 100 horas de processamento por projeto por mês, 1 GB
por projeto (20 GB somando todos), 5 GB de transferência por projeto por mês, até 100 projetos,
sem cartão; o banco "dorme" após 5 minutos parado; cópia de segurança de só 6 horas de histórico
(até 1 GB) e 1 cópia manual por projeto. **Não foi possível confirmar se o plano gratuito permite a
região de São Paulo (`aws-sa-east-1`).**

## Decisão

1. **Banco: Postgres no Neon, plano gratuito**, um **projeto por instituição**, todos na conta da
   Operadora. Mais um projeto da Operadora para o cadastro da rede. (Recomendação do Arquiteto,
   adotada porque a Diretoria não indicou outra: isolamento físico, 1 GB e cópia por instituição,
   fácil entregar ou encerrar uma instituição.)
2. **Região São Paulo (`aws-sa-east-1`) se o plano gratuito permitir.** Se não permitir, a
   entrega 0 para e a Diretoria escolhe: banco nos EUA (junto das funções da Netlify) ou plano pago.
   O código não muda com a região.
3. **O Google continua para três coisas**: login (Google Identity), anexos e fotos (ADR-014, ADR-018),
   e e-mail (ADR-027). O Drive de cada instituição também guarda a **cópia de segurança diária**
   (decisão 5). As planilhas de dados saem de uso.
4. **Estrutura relacional de verdade**: tabelas com tipos próprios (data, dinheiro, verdadeiro/falso),
   chaves estrangeiras, restrições (`CHECK`, `UNIQUE`) e **um schema do Postgres por módulo**
   (`nucleo`, `auditoria`, `orcamento`…), como na ADR-004. Dados sensíveis de atendidos ficam em
   schema próprio (`avaliacao`, `educacao`, `saude`), acessível só pela camada de aplicação.
5. **Cópia de segurança extra** (recomendada na issue; sem objeção da Diretoria): uma rotina diária
   exporta o banco da instituição para um arquivo no Drive dela, guardando os últimos 30 dias. Há
   tela para restaurar a partir desse arquivo. O Drive da instituição segue sendo o cofre.
6. **Migrações no lugar de "Preparar estrutura"**: arquivos SQL versionados no Git, aplicados em
   ordem em cada banco. O banco guarda a versão aplicada; o site recusa com mensagem clara se o
   banco estiver atrás do código, e a rotina e a Rede aplicam as migrações pendentes.
7. **A camada de aplicação não muda de lugar**: permissões pelo `Autorizador`, auditoria só com
   colunas, leitura sensível auditada, nada apagado. O que muda é como se grava:
   - a regra "gravar com a versão lida" vira `UPDATE … WHERE id = ? AND versao = ?`, que
     **fecha a janela de corrida** que as planilhas não permitiam fechar (ADR-011);
   - "nada é apagado" passa a ser **garantido pelo banco**: o papel usado pela aplicação não tem
     permissão de `DELETE` nas tabelas de registros; a auditoria só aceita `INSERT` e `SELECT`.
8. **Transição por módulo, sem dados a migrar**: `lerTabela`, `inserir` e `atualizar` passam a ter
   duas implementações atrás da mesma assinatura (planilha e banco), e cada módulo troca na sua
   entrega. Não há leitura dupla nem transferência de dados. Ao fim, o código de planilha de dados
   é removido.
9. **Demonstração e testes sem dados reais** usam **PGlite** (Postgres rodando dentro do processo,
   sem conta nem rede), com as mesmas migrações. Se o PGlite não couber no limite de tamanho das
   funções da Netlify, a demonstração usa uma implementação em memória (plano B da entrega 1).
10. **Prévias de Pull Request nunca falam com o Neon**: ficam em demonstração, sem credencial. O
    repositório é público (ADR-032) e a regra 9 do `CLAUDE.md` segue valendo.
11. **Conexão por instituição**: o endereço de conexão de cada banco é um segredo, guardado
    **cifrado** no cadastro da rede com a chave `ELO_CHAVE_CREDENCIAIS` (ADR-028), nunca em
    variável de ambiente por instituição. A Operadora usa uma chave de API do Neon (`NEON_API_KEY`)
    para criar o projeto de cada instituição nova.
12. **Rotina e custo de processamento**: a rotina de 15 em 15 minutos (ADR-027) manteria todos os
    bancos acordados o dia todo e estouraria as 100 horas. A rotina passa a rodar de 15 em 15
    minutos só em horário comercial e de hora em hora fora dele (ver a especificação, regra 12).

## Consequências

- **Custo: zero** no plano gratuito, enquanto couber nos limites. Ponto de atenção: processamento
  (100 horas por projeto) e 1 GB por instituição. Se faltar, o plano pago do Neon (Launch, por uso)
  entra por projeto, sem mudar o código.
- **Custódia dos dados muda**: hoje os dados ficam no Drive da instituição e a Operadora não os vê;
  com a decisão 1, ficam em conta de banco da Operadora. Nenhuma tela do Elo mostra dados de uma
  instituição à Operadora, mas tecnicamente ela administra a conta. Isso exige **atualizar o termo
  de adesão e o guia** (a Operadora passa a operadora de dados em banco próprio; o Neon entra
  como subcontratado), e a revisão do jurídico. A cópia diária segue no Drive da instituição.
- **LGPD**: com banco em São Paulo, os dados em repouso ficam no Brasil, mas as funções da
  Netlify (plano gratuito) rodam nos EUA e processam os dados: **a transferência internacional
  continua** e precisa constar da análise de LGPD, como já pedia a ADR-011. Se a região não for
  São Paulo, o banco também fica fora do Brasil.
- **Latência**: função nos EUA falando com banco em São Paulo soma tempo por consulta. A regra é
  poucas consultas por tela (junções no banco). A entrega 1 mede e registra.
- **Primeira consulta após 5 minutos parado é mais lenta** (o banco "dorme"). Aceitável; a rotina
  de horário comercial ameniza.
- A cópia de segurança nativa do plano gratuito (6 horas) é curta: por isso a cópia diária no Drive
  é obrigatória nesta decisão, e sem ela nenhuma instituição entra em uso real.
- Os arquivos `docs/transferencia-operadora.md`, `docs/guia-adesao-instituicao.md`,
  `docs/termo-adesao.md`, `docs/especificacao-rede.md` e o manual mudam na entrega final.
- A ADR-017 passa a dizer que foi revista por esta; a ADR-011 mantém login, camada de aplicação,
  demonstração e publicação, e deixa de valer no armazenamento.
