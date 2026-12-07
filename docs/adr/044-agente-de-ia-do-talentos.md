# ADR-044 · Agente de IA do Talentos (preenchimento do currículo)

Situação: aceita (decisão da Diretoria em 07/12/2026, na issue #300) · Proposta: #296 (entrega T4)
Complementa: ADR-041 (login público de candidatos), ADR-027 (contrato de e-mail, mesmo padrão)

## Contexto

O candidato do Talentos pode pedir ajuda para preencher o currículo falando, digitando ou enviando um
arquivo pronto. Isso exige um serviço de IA externo, com custo por uso e com texto de pessoa de fora da
instituição saindo do Elo. A Diretoria decidiu (07/12/2026): serviço de IA de texto da Anthropic (Claude),
chamado pela camada de aplicação; voz pelo reconhecimento do próprio navegador; 10 usos por candidato por dia.

## Decisão

1. **Contrato `AgentePreenchimento`** (`src/modulos/talentos/agente/`), com duas implementações: `AgenteAnthropic`
   (chamada HTTPS direta à API de mensagens, sem biblioteca nova) e `AgenteMemoria` (demonstração e testes; nada sai).
2. **Chave só no ambiente**: `ANTHROPIC_API_KEY` (Secret/variável da Netlify, cadastrada pela Diretoria com o DevOps);
   `ANTHROPIC_MODELO` é opcional (padrão `claude-haiku-5-5`, o mais barato). Sem a chave, o agente fica desligado e a
   tela some com o assistente. A demonstração e os testes nunca precisam dela. A chave está em `.github/chaves.json`.
3. **O que vai ao serviço (regra 26):** só o texto que o candidato digitou ou falou, ou o arquivo do currículo que ele
   enviou naquele momento (PDF vai como documento; Word `.docx` vai como texto extraído no servidor). Nunca nome, e-mail,
   CPF, endereço, respostas de fit cultural, aderência nem dado de outro candidato. A tela avisa para não digitar CPF
   nem endereço, e a instrução ao modelo manda ignorar esses dados. Word antigo (`.doc`) não é lido: o candidato salva como
   `.docx` ou PDF, ou preenche à mão.
4. **O agente não grava.** Devolve um rascunho saneado (tamanhos, listas, níveis e datas que o formulário aceita); a tela
   preenche só campos vazios, destaca o que foi preenchido e o candidato salva pelo caso de uso de sempre.
5. **Falha nunca trava**: erro, demora (45 s) ou resposta sem os campos viram o aviso "Não conseguimos preencher
   automaticamente agora. Pode preencher à mão." O corpo do erro do serviço nunca é repetido nem registrado.
6. **Limite de 10 usos por candidato por dia** (dia de Brasília), contado na auditoria (`entidade AgentePreenchimento`,
   só a origem `texto` ou `arquivo`, nunca o conteúdo), sem tabela nova. O uso conta antes da chamada, porque o serviço
   cobra mesmo quando a resposta falha.
7. **Voz**: Web Speech API do navegador (`pt-BR`); o áudio não passa pelo Elo. Navegador sem suporte não mostra o botão.
8. **O arquivo enviado para leitura não é guardado** pelo agente (é lido em memória e descartado), o que reduz o dado
   retido. O envio ao Drive da T1 continua separado.

## Consequências

- Custo: uma chamada por uso, em geral centavos; teto de 10 por candidato por dia.
- Dado de candidato é processado por um terceiro (Anthropic). A política de privacidade e o consentimento do candidato
  são tratados pelo DPO da instituição; a tela traz o aviso no ponto de uso.
- Trocar de serviço é trocar a implementação do contrato, sem mexer em tela nem em regras.
- Limite contado na auditoria lê o registro do candidato a cada uso; se a auditoria crescer muito, vale um contador próprio.
