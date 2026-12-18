# Atualização de dependências: plano de priorização dos alertas do Dependabot

Issue #374. Especificado em 15/12/2026. Alcance decidido pela Diretoria: **só o plano de priorização**
(o que atualizar primeiro e o que pode esperar). Nenhum código muda nesta etapa; cada atualização
vira uma entrega própria depois da aprovação deste plano.

## Objetivo e para quem

Dar à Diretoria uma ordem clara para fechar os 15 alertas abertos no `package-lock.json`
(1 crítico, 5 altos, 9 moderados), com o risco real de cada um para o Elo e o que ela precisa conferir
na prévia de cada entrega.

## Como o risco foi avaliado

O risco real depende de **onde o pacote roda** e de **quem controla a entrada**:

- **Só desenvolvimento** (eslint, vitest, tailwind): roda no ambiente de construção, nunca no site
  publicado. Risco para quem usa o Elo: nenhum direto.
- **No site publicado** (`next`, `exceljs` e o que ele traz): roda no servidor com dados de pessoas.
  Risco real.
- Os alertas do `cross-spawn` valem **só no Windows**; o site e a automação rodam em Linux.

Versões conferidas no repositório em 15/12/2026 (`npm ls`, `npm audit`). Os alertas são os listados
nos comentários da issue (#1 a #16, sem o #15, que não está na lista da Diretoria; ver "Decisões tomadas
sozinho").

## Alertas por prioridade

### Prioridade 1: pacotes que rodam no site (`next`), correção pequena e segura

| Alertas | Pacote (versão atual) | Gravidade | Correção |
| --- | --- | --- | --- |
| #7, #8, #9 | Next.js 15.5.28 (direto) | 3 moderados | Subir para **15.5.29**, mesma versão maior (o `npm audit` confirma que resolve). Trocar também `eslint-config-next` para a mesma versão. |
| #1, #3, #4, #5 | PostCSS 8.4.31 (embutido no Next.js) | 1 alto + 1 alto + 2 moderados | **Correção na construção (16/12/2026):** a 15.5.29 do Next.js ainda embute o PostCSS 8.4.31; a saída foi um `overrides` do `next` para `postcss ^8.5.35`. A outra cópia (8.5.31, via Tailwind e Vite) sobe com `npm update postcss`, sem mudar `package.json`. |

Por que primeiro: são os únicos que rodam no site publicado e vêm de uma atualização de mesma versão
maior. Entrega 1.

**Como a Diretoria confere na prévia:** entrar com o perfil de demonstração, abrir Portal, uma tela
de lista e uma tela com formulário; as telas devem ficar iguais ao que já existe.

### Prioridade 2: `exceljs` e o que ele traz (importação de planilha, roda no servidor)

| Alertas | Pacote (versão atual) | Gravidade | Situação |
| --- | --- | --- | --- |
| #16 | unzipper 0.10.14 (via exceljs) | Alto | Corrigido na 0.12.5. |
| #2 | uuid 8.3.2 (via exceljs) | Moderado | Corrigido a partir da 11.1.1. |
| #14 | glob 7.2.3 (via exceljs) | Moderado | Corrigido em versão nova do glob. |

O `exceljs` 4.4.0 já é a última versão e **prende** as versões antigas desses três; por isso o
`npm audit` sugere, errado, "voltar" para o exceljs 1.7.0. Não vamos fazer isso. A saída é forçar as
versões novas dos três com `overrides` no `package.json`.

**Risco real, conferido no código:** o Elo lê planilha enviada pela pessoa com `livro.xlsx.load`
(`src/nucleo/importacao/leitura-xlsx.ts` e `src/modulos/orcamento/aplicacao/importacao.ts`). Esse
caminho **não usa o `unzipper`** (ele só é usado na leitura em fluxo do exceljs, que o Elo não usa) e
nada é gravado em disco. Por isso o alerta alto #16 (escrita de arquivo ao descompactar) **não é
alcançável hoje**. Ainda assim sobe, porque é alto e a correção é pequena.

Entrega 2, com cuidado: a mudança de versões internas pode alterar a leitura de planilhas. Condição
de pronto: os testes de importação existentes (`importacao.test.ts`, `importacao-itens.test.ts`,
`codigo-conta.test.ts`) passam sem alteração, e a importação de uma planilha de demonstração segue
igual. Se algum `override` quebrar a leitura, aquele pacote fica de fora e o motivo vai para o
roadmap.

**Como a Diretoria confere na prévia:** importar uma planilha de demonstração no Orçamento e no
cadastro de pessoas em lote; o resultado deve ser igual ao de antes.

### Prioridade 3: só desenvolvimento, correção automática, sem mudar o site

| Alertas | Pacote (versão atual) | Gravidade | Correção |
| --- | --- | --- | --- |
| #10 | cross-spawn 7.0.6 | **Crítico** | `npm update cross-spawn` (corrigido na 7.1.0). |
| #12, #13 | cross-spawn 7.0.6 | 2 altos | Mesma atualização. |
| #6, #11 | minimatch 3.1.5, 5.1.9, 10.2.6 | 2 moderados | `npm update minimatch`; as cópias presas por pacotes antigos (eslint, exceljs) podem precisar de `overrides`. |

O crítico fica nesta prioridade (e não na primeira) **de propósito**: é o único crítico, mas só vale no
Windows e só em ferramenta de desenvolvimento (eslint). Nenhuma pessoa nem o site publicado correm
risco. Mesmo assim, a correção é de uma linha no `package-lock.json` e custa quase nada, então entra
logo depois das duas primeiras, na **Entrega 3**. Se a Diretoria preferir, ela pode ser a primeira
(ver "Decisões tomadas sozinho", item 1).

Critério de pronto: `npm run verificar` e `npm run build` verdes; nenhum arquivo de `src/` muda.

## O que pode esperar

Nada fica sem plano: os 15 alertas estão nas três entregas. O que pode esperar, se a Diretoria quiser
adiar, é a **Entrega 2** (exceljs), por ser a de menor risco real e a única que pode exigir ajuste.

## Entregas (cada uma com prévia própria)

1. **Next.js 15.5.29 e PostCSS** (alertas #1, #3, #4, #5, #7, #8, #9). Prévia: telas iguais.
2. **Versões internas do exceljs** (alertas #2, #14, #16). Prévia: importação de planilha igual.
3. **Ferramentas de desenvolvimento** (alertas #6, #10, #11, #12, #13). Sem mudança visível.

Nenhuma das três muda a versão maior do Next.js (a 16 não entra: não é necessária para fechar nenhum
alerta). Cada uma é um PR com `Entrega #<sub-issue>` e entra na fila da publicação semanal (ADR-019);
nenhuma pede publicação fora da agenda.

## Fica de fora

- Regra permanente (prazo para corrigir alerta, agrupamento do Dependabot): a Diretoria limitou esta
  proposta ao plano. Registrado no `docs/roadmap.md`.
- Subir o Next.js para a versão 16 ou trocar o `exceljs` por outra biblioteca.
- Qualquer mudança de código em `src/`.

## Frentes

`infraestrutura` (dependências, `package.json` e `package-lock.json`) e `regras e dados` (só para
conferir os testes de importação na Entrega 2). Não há tela nova nem gráfico.

## Decisões tomadas sozinho (custo se estiverem erradas)

1. **Ordem 1 Next.js, 2 exceljs, 3 desenvolvimento**, por risco real e não por gravidade do rótulo.
   Se a Diretoria preferir seguir a gravidade (o crítico primeiro), basta trocar a ordem das entregas;
   o custo é baixo, porque são independentes.
2. **A Entrega 3 não é adiada**, mesmo sem risco real, por custar quase nada. Se errada: só um PR a mais.
3. **Alerta #15 não consta** nas listas coladas (os números vão de #1 a #16, e o #15 não apareceu em
   nenhum dos comentários). A soma dos listados é 15, então #15 provavelmente é um alerta já fechado.
   Se aparecer um alerta novo, entra na Entrega mais próxima do mesmo pacote.
4. **Não seguir a sugestão do `npm audit`** de "voltar" o `exceljs` para a 1.7.0: seria uma troca para
   uma versão mais antiga, que quebraria a importação. Custo se errada: nenhum; as versões internas
   sobem por `overrides`.
5. **Sem ADR**: não há decisão de arquitetura, só manutenção de versões.

## Critérios de pronto desta especificação

A Diretoria aprova a ordem das três entregas. Depois da aprovação abrem-se as três sub-issues, uma por
entrega, na ordem acima.
