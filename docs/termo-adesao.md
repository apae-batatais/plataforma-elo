# Termo de adesão ao Elo (modelo)

> Sem pasta no Drive, o Elo não guarda arquivos (fotos, vídeos, currículos enviados, anexos) da instituição (ADR-053).

> **Modelo para revisão da assessoria jurídica.** O Elo não dá parecer jurídico. Tudo em
> `[a preencher]` depende da Diretoria; nada foi inventado. Os exemplos são fictícios.

## 1. Partes
- **Instituição (controladora):** razão social `[a preencher]`, CNPJ `[a preencher]`, endereço
  `[a preencher]`, representante `[a preencher]`.
- **Operadora (operadora, nos termos da LGPD):** razão social `[a preencher]`, CNPJ
  `[a preencher]`, endereço `[a preencher]`, representante `[a preencher]`. Hoje a Operadora é a
  Apae Batatais.

## 2. Objeto
Uso da plataforma Elo pela Instituição. Os dados da Instituição ficam no Google Drive **da própria
Instituição**; a Operadora mantém o sistema que os acessa.

## 3. Papéis na LGPD e obrigações da Operadora
A Instituição é **controladora** e a Operadora é **operadora**. A Operadora se obriga a:
1. tratar os dados **somente conforme as instruções** da Instituição;
2. manter **sigilo** e exigir o mesmo de quem atue por ela;
3. adotar medidas de **segurança** (cláusula 4);
4. **avisar a Instituição** de incidente de segurança em prazo de `[a preencher]`;
5. **apoiar** a Instituição no atendimento aos direitos dos titulares;
6. ao fim do contrato, **devolver ou eliminar** os dados que estejam com ela, conforme a
   Instituição decidir. Os dados do Elo ficam no banco da Instituição (Postgres, projeto próprio, em conta da
   Operadora, ADR-042); só fotos, vídeos e currículos ficam no Drive da Instituição.

## 4. Segurança
- A entrada é **somente com e-mail do domínio** da Instituição.
- Há **auditoria** de leituras de dados sensíveis e de alterações. O registro guarda quais colunas
  mudaram, nunca os valores.
- A Administração da rede (Operadora) **não vê** pessoas, folha nem orçamento da Instituição.
- Nada é apagado pelo Elo: registros são encerrados, não excluídos.

## 5. Drive compartilhado com membros restritos
A **TI da Instituição** é responsável por manter como membros do Drive compartilhado "Elo ·
<instituição>" apenas a conta de serviço do Elo e uma ou duas pessoas da TI ou da Diretoria, e por
revisar a lista quando alguém sair. O Elo não confere os membros. Quem é membro vê os arquivos do
Drive (fotos, vídeos e currículos). Os dados de pessoas atendidas, de folha e de orçamento ficam no banco,
não no Drive. Ver `docs/guia-adesao-instituicao.md`.

## 5b. Banco de dados na conta da Operadora
Cada Instituição tem um projeto de banco próprio (isolamento físico), numa conta da Operadora. A Operadora
**não lê** esses dados pelas telas do Elo (ADR-012). A cópia de segurança é o histórico de 6 horas do
provedor (decisão da Diretoria de 02/12/2026): um erro percebido depois disso não tem volta. Se a
Instituição sair, a Operadora entrega os dados e encerra o projeto. `[a revisar pela assessoria jurídica
antes do primeiro dado real]`.

## 6. Transferência internacional de dados
As funções do servidor do Elo rodam em infraestrutura fora do Brasil (Estados Unidos). Este termo
registra essa transferência. Base legal e salvaguardas: `[a preencher pela assessoria jurídica]`.

## 7. Encarregado (DPO)
- Da Instituição: `[a preencher]`.
- Da Operadora: `[a preencher]` (a definição do encarregado da Apae Batatais é a pendência #69 e
  não é resolvida neste modelo).

## 8. Custo
Rateio ou mensalidade: `[a preencher]` (decisão da Diretoria).

## 9. Suspensão, saída e troca da Operadora
- **Suspensão:** ninguém da Instituição entra; os dados continuam no Drive dela. Motivos e prazos:
  `[a preencher]`.
- **Saída:** a Instituição pode sair a qualquer momento nos termos de `[a preencher]`; seus dados
  já estão no Drive dela.
- **Troca da Operadora:** se o Elo passar a uma empresa, a empresa assume o papel de Operadora
  neste termo, **sem mudança para a Instituição**. A Instituição é avisada antes (prazo
  `[a preencher]`).

## 10. A Apae Batatais
A Apae Batatais assina este termo como as demais instituições, como instituição usuária.

## 11. Foro e vigência
`[a preencher]`.

Local e data: `[a preencher]`

Assinaturas: Instituição `[a preencher]` · Operadora `[a preencher]`
