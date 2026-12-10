# ADR-031 · Capacidade da esteira: planejamento semanal, fila de construção e cota de minutos

- Situação: aceita
- Data: 2026-11-16
- Complementa: ADR-019 (desenvolvimento automatizado pelo GitHub)

## Contexto

Em 16/11/2026 a cota gratuita de minutos do GitHub Actions da organização (2.000 por mês, limite de
gasto US$ 0) acabou: agentes, prévias, merges automáticos e publicação pararam até 01/12. A
estimativa de 1º a 16/11 foi de cerca de 1.900 minutos, puxada pelo ritmo de muitas entregas por
dia (verificação, prévias e agentes) e por conflitos em cadeia entre PRs abertos ao mesmo tempo.
Depois da fase inicial, a tendência é estabilizar e trabalhar com prazos. A Diretoria decidiu
(16/11/2026) planejar pelo esforço disponível, sem deixar entrega começada pela metade.

## Decisão

1. **Planejamento semanal**, alinhado com a publicação de sexta: uma linha do raio-x do DevOps de
   sexta com o que entra na semana seguinte e em que ordem; a prioridade é decidida pela Diretoria.
   (Até 09/12/2026 era fechado pelo Scrum Master, papel retirado da metodologia, issue #315.)
2. **Capacidade = minutos do mês.** O DevOps estima o gasto pelas execuções registradas
   (`.github/scripts/consumo.mjs`; o número oficial está só na página de cobrança, que só a
   Diretoria vê) e mede o custo de cada entrega. Reserva fixa para o que roda sempre (verificar a
   `main`, publicar, Fluxo, correções).
3. **No máximo 2 entregas em construção.** Especificação aprovada entra na fila ("Pronta para
   construir"); entrega aprovada abre vaga. O workflow **Fila** (`fila.yml`, chamado pela
   Aprovação) chama o Desenvolvedor das próximas, na ordem das etiquetas de prioridade e, no empate,
   a mais antiga (desde 09/12/2026, #317; antes era a ordem do quadro).
   Issue em construção com "pergunta aberta" não ocupa vaga.
4. **Faixas de consumo.** Acima de 70% da cota: o DevOps avisa a Diretoria no raio-x. Acima de
   85%: o DevOps abre uma "pendência da Diretoria" com a etiqueta `cota: pausa`; enquanto ela
   estiver aberta, nenhuma entrega nova começa (as em construção terminam). Com o "pode seguir" da
   Diretoria, o DevOps fecha a pendência e chama a Fila.

## Consequências

- O site nunca recebe entrega pela metade (só entra na `main` PR verificado e aprovado); o que a
  decisão evita é entrega travada no meio por falta de minutos.
- Menos conflitos entre PRs e menos minutos gastos com atualizações.
- Entregas esperam mais na fila em semanas de muitas aprovações; furar a fila é pedido da Diretoria
  ao DevOps (chamar o Desenvolvedor à mão).
- Desde 09/12/2026 (#317) a Fila não lê mais a ordem do quadro: a prioridade é a etiqueta
  `prioridade: …`. O espelho das etapas no quadro continua, então `QUADRO_TOKEN` e o aviso de
  vencimento (`vencimentos.yml`) continuam necessários.
- O saldo estimado pode diferir um pouco do oficial; as faixas têm folga para isso.

## Revisão de 20/11/2026

Com o repositório público (ADR-032), a cota de minutos deixou de limitar. A Diretoria subiu o limite
para **3 entregas em construção** e pediu controle de conflitos: a Fila evita chamar duas entregas
do mesmo app ao mesmo tempo (etiqueta "app: …"; "app: novo" não conta) e só repete o app quando não
há alternativa, para a vaga não ficar parada. Se aparecerem falhas por limite de uso da assinatura
do Claude, o DevOps volta para 2 e avisa.

## Revisão de 10/12/2026

O repositório voltou a privado (ADR-046): a cota de 2.000 minutos por mês volta a limitar, e as faixas
de consumo (aviso aos 70%, pausa aos 85%) voltam a valer, com o consumo no raio-x do DevOps.
