/** Avisos da folha prevista nos painéis de execução (#403). */
import { Aviso } from '@/ui/aviso';
import { LinkBotao } from '@/ui/botao';
import { reais } from './formato';

export function AvisoFolha({ folha, aviso, podeEscolher }: {
  folha: { ano: number; anual: number; grupo: string; item: string | null; automatica: boolean } | null;
  aviso: string | null;
  podeEscolher: boolean;
}) {
  const escolher = podeEscolher ? (
    <LinkBotao variante="secundario" href={`/orcamento/previsao/folha-no-plano?ano=${folha?.ano ?? ''}`}>
      Escolher o Grupo da folha
    </LinkBotao>
  ) : undefined;
  return (
    <>
      {aviso && <Aviso tipo="info">{aviso}</Aviso>}
      {folha?.automatica && (
        <Aviso tipo="info" titulo="Folha de pagamento (automática)" acao={escolher}>
          O previsto da folha ({reais(folha.anual)} no ano) aparece numa linha própria. Para ver ao lado do salário lançado, escolha o Grupo da folha em Cadastros.
        </Aviso>
      )}
    </>
  );
}
