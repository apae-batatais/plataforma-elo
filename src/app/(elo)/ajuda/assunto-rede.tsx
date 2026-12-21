import type { ReactNode } from 'react';
import { CopiarMensagem } from './copiar-mensagem';
import type { Assunto } from './tipo-assunto';

/**
 * Assunto da Administração da rede (proposta #383). Fica na mesma fonte da Ajuda (ADR-040), mas só aparece no
 * manual completo e em `/rede/ajuda` (campo `somenteRede`). Os rótulos dos botões são os da tela da Rede.
 */

/** Mensagem-modelo para o superadministrador do Google Workspace (decisão da Diretoria, 16/12/2026). */
export const MENSAGEM_SUPERADMIN = {
  assunto: 'Autorização para o Elo enviar e-mails da instituição (Google Workspace)',
  paragrafos: [
    'Olá, [nome],',
    'A instituição usa o Elo, nossa plataforma de gestão, e precisamos que ele envie e-mails automáticos (confirmação de cadastro, avisos e lembretes) a partir do endereço [nao-responda@dominio-da-instituicao].',
    'Para isso, é preciso que um superadministrador do Google Workspace autorize a conta de serviço do Elo uma única vez. O Elo nunca recebe a senha de ninguém e só ganha permissão para enviar e-mails; ele não lê nenhuma caixa de entrada.',
  ],
  delegacao: [
    'Em admin.google.com, vá em Segurança › Acesso e controle de dados › Controles de API › Gerenciar delegação em todo o domínio.',
    'Clique em Adicionar novo e preencha: ID do cliente: [número informado pela administração do Elo]; Escopos do OAuth: https://www.googleapis.com/auth/gmail.send',
    'Clique em Autorizar.',
  ],
  endereco:
    'Em Diretório › Usuários, confira se [nao-responda@dominio-da-instituicao] existe como usuário, não como grupo. Ele precisa estar ativo, com licença do Workspace e com o Gmail ativado. Se ainda não existir, crie o usuário.',
  fim: [
    'Quando terminar, me avise, por favor. Eu faço o teste de envio pelo Elo. A autorização pode levar de alguns minutos a algumas horas para valer.',
    'Obrigado,',
    '[seu nome]',
  ],
};

const textoDaMensagem = () => {
  const m = MENSAGEM_SUPERADMIN;
  return [
    `Assunto: ${m.assunto}`,
    '',
    ...m.paragrafos.flatMap((p) => [p, '']),
    '1. Delegação em todo o domínio',
    ...m.delegacao.map((p, i) => `${i + 1}. ${p}`),
    '',
    '2. O endereço de envio',
    m.endereco,
    '',
    ...m.fim,
  ].join('\n');
};

/** Cada mensagem de erro do E-mail de teste, na ordem em que o código as produz. */
export const MENSAGENS_DO_EMAIL_DE_TESTE: { mensagem: string; significa: string; fazer: string }[] = [
  {
    mensagem: 'Esta instituição ainda não tem o e-mail de envio.',
    significa: 'O campo E-mail de envio está vazio no cadastro.',
    fazer: 'Em Instituições › Alterar, preencha o E-mail de envio e salve. O botão E-mail de teste só aparece depois disso.',
  },
  {
    mensagem: 'O e-mail de envio precisa ser do domínio da instituição.',
    significa: 'O endereço digitado é de outro domínio.',
    fazer: 'Use um endereço do mesmo domínio dos e-mails da equipe, como nao-responda@ seguido do domínio da instituição.',
  },
  {
    mensagem: 'O Google não autorizou o Elo a enviar em nome do e-mail de envio.',
    significa: 'A delegação no domínio ainda não foi cadastrada, está com ID do cliente ou escopo errado, ou o endereço não existe como usuário.',
    fazer:
      'Peça ao superadministrador do Google Workspace para conferir a delegação (ID do cliente e escopo gmail.send) e o usuário. Depois de cadastrar, a autorização pode levar de minutos a algumas horas: tente de novo mais tarde.',
  },
  {
    mensagem: 'A Gmail API não está ativada no projeto do Google Cloud da conta de serviço.',
    significa: 'A Gmail API ainda não foi ativada para o Elo.',
    fazer: 'Quem administra o Google Cloud do Elo ativa em APIs e serviços › Biblioteca › Gmail API. É feito uma vez para toda a rede.',
  },
  {
    mensagem: 'O Gmail recusou o envio (401 ou 403).',
    significa: 'O Google reconheceu o Elo, mas não deixou enviar em nome desse endereço.',
    fazer:
      'Confira a delegação (escopo gmail.send) e se o endereço é do domínio da instituição, é um usuário ativo, com licença do Workspace e Gmail ativado.',
  },
  {
    mensagem: 'Limite diário de envios do Gmail atingido.',
    significa: 'O Gmail já recebeu o máximo de envios do dia para esse endereço.',
    fazer: 'Nada a corrigir: tente de novo mais tarde.',
  },
  {
    mensagem: 'O Gmail recusou a mensagem (400).',
    significa: 'O Gmail não aceitou o endereço de envio ou o destino do teste.',
    fazer: 'Confira se o E-mail de envio está escrito certo e se o seu e-mail de acesso é válido.',
  },
];

const Passos = ({ itens }: { itens: ReactNode[] }) => (
  <ol className="list-decimal space-y-1.5 pl-5">
    {itens.map((t, i) => (
      <li key={i}>{t}</li>
    ))}
  </ol>
);
const Sub = ({ id, children }: { id: string; children: ReactNode }) => (
  <h3 id={id} className="mt-5 scroll-mt-6 font-semibold first:mt-0">
    {children}
  </h3>
);

export function assuntoDaRede(): Assunto {
  const m = MENSAGEM_SUPERADMIN;
  return {
    id: 'rede',
    somenteRede: true,
    titulo: 'Administração da rede: instituições, banco e e-mail de envio',
    resumo: 'Criar a instituição e o banco, atualizar o banco depois de cada publicação e configurar o e-mail de envio.',
    conteudo: (
      <>
        <nav aria-label="Seções deste assunto" className="mb-4 print:hidden">
          <ol className="list-decimal space-y-1 pl-5">
            <li><a className="underline" href="#rede-criar">Criar a instituição e o banco</a></li>
            <li><a className="underline" href="#rede-atualizar">Atualizar banco e Aplicar atualização</a></li>
            <li><a className="underline" href="#rede-email">E-mail de envio</a></li>
            <li><a className="underline" href="#rede-mensagem">Mensagem para o superadministrador</a></li>
            <li><a className="underline" href="#rede-pagamento">Planos e pagamento</a></li>
          </ol>
        </nav>

        <Sub id="rede-criar">1. Criar a instituição e o banco</Sub>
        <Passos
          itens={[
            'Na área da Rede, em Instituições, cadastre a instituição. Ela começa “em preparação”.',
            'Se a instituição tem Google Workspace, cole o link da pasta de arquivos (opcional). Ao salvar, o Elo confere a pasta. Sem pasta, a instituição funciona sem fotos, vídeos, currículos e anexos; sem e-mail de envio, os avisos aparecem só dentro do Elo.',
            'Na linha da instituição, clique em Conferir. A tela diz em português o que falta, sem gravar nada.',
            'Clique em Criar banco. O Elo cria o banco da instituição e grava a configuração inicial. Se falhar, a tela mostra o motivo; corrija e use Tentar de novo.',
            'Com tudo em dia, clique em Ativar. A partir daí a equipe entra pelo endereço da instituição.',
          ]}
        />

        <Sub id="rede-atualizar">2. Atualizar banco e Aplicar atualização: quando e por quê</Sub>
        <p>
          Depois de <strong>cada publicação</strong> do Elo, o banco de cada instituição <strong>não se atualiza sozinho</strong>. Enquanto isso não é feito,
          a instituição mostra “O Elo está sendo atualizado”. Esperar não resolve: é preciso fazer os passos abaixo.
        </p>
        <Passos
          itens={[
            'Na área da Rede, abra Conferir na instituição.',
            'Se a tela pedir, clique em Atualizar banco.',
            'Clique em Aplicar atualização. Para todas as instituições de uma vez, use Aplicar atualização em todas.',
            'Quem estava usando o Elo sai e entra de novo.',
          ]}
        />
        <p className="mt-2">Nada é apagado: a atualização só acrescenta o que a nova versão precisa.</p>

        <Sub id="rede-email">3. E-mail de envio</Sub>
        <p>
          É o endereço de onde saem os avisos do Elo (confirmação de cadastro, avisos e lembretes), sempre um endereço institucional do tipo
          nao-responda@ seguido do domínio, nunca a conta de uma pessoa. <strong>Sem ele o Elo funciona igual, mas não envia e-mail e o cadastro de candidatos fica recusado.</strong>
        </p>
        <h4 className="mt-3 font-semibold">Quem é superadministrador do Google Workspace faz uma vez</h4>
        <Passos
          itens={[
            'No Admin do Google, em Segurança › Acesso e controle de dados › Controles de API › Gerenciar delegação em todo o domínio, adicione o ID do cliente da conta de serviço do Elo com o único escopo https://www.googleapis.com/auth/gmail.send.',
            'Em Diretório › Usuários, confira que o endereço de envio existe como usuário (não grupo), ativo, com licença do Workspace e com o Gmail ativado. Se não existir, crie.',
          ]}
        />
        <p className="mt-2">
          Quem administra o Elo na instituição pode não ter essa conta: use a mensagem pronta da seção 4. Os nomes dos menus do Google mudam de tempos em tempos; se um nome
          estiver diferente, procure por “delegação em todo o domínio” no Admin do Google.
        </p>
        <h4 className="mt-3 font-semibold">A Administração da rede faz</h4>
        <Passos
          itens={[
            'Descubra o ID do cliente: no Google Cloud, IAM e administrador › Contas de serviço › a conta de serviço do Elo › ID exclusivo (um número). Passe esse número à instituição.',
            'Depois que o superadministrador avisar, abra Instituições › Alterar, preencha E-mail de envio (do domínio da instituição) e salve.',
            'Na linha da instituição, clique em E-mail de teste e confirme em Enviar teste. A mensagem chega só para quem clicou.',
            'Se aparecer erro, veja a tabela abaixo.',
          ]}
        />
        <h4 className="mt-3 font-semibold">Mensagens do E-mail de teste</h4>
        <ul className="mt-1 space-y-3">
          {MENSAGENS_DO_EMAIL_DE_TESTE.map((l) => (
            <li key={l.mensagem} className="rounded-cartao border border-borda p-3 print:break-inside-avoid">
              <p className="font-semibold">{l.mensagem}</p>
              <p><span className="text-texto-suave">O que significa: </span>{l.significa}</p>
              <p><span className="text-texto-suave">O que fazer: </span>{l.fazer}</p>
            </li>
          ))}
        </ul>

        <Sub id="rede-mensagem">4. Mensagem para o superadministrador</Sub>
        <p>Encaminhe o texto abaixo a quem é superadministrador do Google Workspace da instituição. Troque os campos entre colchetes.</p>
        <CopiarMensagem texto={textoDaMensagem()}>
          <p><strong>Assunto:</strong> {m.assunto}</p>
          {m.paragrafos.map((p) => (
            <p key={p}>{p}</p>
          ))}
          <p className="font-semibold">1. Delegação em todo o domínio</p>
          <Passos itens={m.delegacao} />
          <p className="font-semibold">2. O endereço de envio</p>
          <p>{m.endereco}</p>
          {m.fim.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </CopiarMensagem>

        <Sub id="rede-pagamento">5. Planos e pagamento</Sub>
        <p>
          O Elo não cobra: a cobrança é feita por fora e você avisa o Elo de que o pagamento chegou. Instituição sem plano cadastrado é <strong>isenta</strong> e funciona como sempre.
        </p>
        <Passos
          itens={[
            'Em Instituições, abra o cadastro e preencha Plano e cobrança: plano, ciclo, complementos e o e-mail que recebe os avisos.',
            'Quando o pagamento chegar, clique em Marcar pagamento, confira a data de recebimento e confirme. O novo vencimento é mostrado na hora (30 dias no mensal, 1 ano no anual; se o pagamento veio adiantado, soma ao vencimento atual).',
            'Enquanto não houver o primeiro pagamento, o botão Ativar fica bloqueado.',
            'Para corrigir um lançamento errado, abra Pagamentos na linha da instituição e use Estornar último pagamento: o vencimento volta ao que era e o estorno fica registrado. Nada é apagado.',
          ]}
        />
        <h4 className="mt-3 font-semibold">O que acontece no vencimento</h4>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>No dia do vencimento, o Elo manda um e-mail ao contato de cobrança e mostra uma faixa de aviso para a Administração da instituição.</li>
          <li>Há 5 dias de tolerância. No último, sai um segundo e-mail avisando que o acesso será suspenso à meia-noite.</li>
          <li>Passada a tolerância sem pagamento, o Elo suspende a instituição sozinho (a rotina roda a cada 15 minutos, então pode haver pequeno atraso). Os dados continuam guardados.</li>
          <li>Ao marcar o pagamento, o acesso volta sozinho, mas só se a suspensão foi por falta de pagamento. Uma suspensão feita por você, à mão, nunca é desfeita por um pagamento.</li>
        </ul>
      </>
    ),
  };
}
