# ADR-054 · Talentos como app no menu e porta do candidato em `/talentos-vagas`

- Situação: aceita (especificação da #436 aprovada; entrega construída)
- Data: 2026-12-21
- Substitui em parte: a decisão "não criar manifesto para o Talentos" da #378 (`src/modulos/talentos/especificacao.md`)
- Altera os endereços de: ADR-041 (login público de candidatos), ADR-051 (imagens públicas) e ADR-052 (endereço `/i/<código>/talentos`)

## Contexto

O Talentos tinha as telas de gestão dentro de Administração porque `/talentos` era a porta pública do candidato e o
manifesto de um app exige uma `rota` própria, que viraria cartão no portal. A Diretoria quer o Talentos como app de
verdade no menu. A divulgação pública ainda não foi divulgada, então o endereço pode mudar sem redirecionamento.

## Decisão

- O app dos colaboradores fica em `/talentos` (manifesto `talentos`, itens: Vagas e candidatos, Cargos, Modelos de
  etapas, Divulgação do Talentos). As telas saem de Administração por completo.
- A porta pública do candidato passa para `/talentos-vagas` e, por instituição, `/i/<código>/talentos-vagas/...`.
  Sem redirecionamento do endereço antigo (decisão da Diretoria).
- O manifesto só descreve o app; a porta pública continua **fora** do contrato, como a Rede. Uma mudança no
  contrato do Núcleo: `permissaoAcesso` e a `permissao` de cada item de menu aceitam uma permissão **ou uma lista
  ("qualquer uma")**, para manter exatamente quem vê "Vagas e candidatos" hoje. Retrocompatível.
- As ligações permissão ↔ perfil do Talentos passam de `PERMISSOES_INICIAIS` para o `permissoesPorPerfil` do
  manifesto, como nos outros apps (decisão da Diretoria, 22/12/2026), sem mudar nenhum par (perfil, permissão);
  nenhum perfil novo.

## Consequências

- Mudança no Núcleo (`manifesto.ts`, `registro.ts`) por pedido explícito da proposta, com teste.
- Links de e-mail e URLs de imagem do endereço antigo deixam de funcionar (só havia dados de teste).
- O Talentos ganha cor própria, registrada na identidade visual (decisão da Diretoria, 22/12/2026).
- Um app a mais na grade do início e no menu "Apps", para os perfis que o usam.
