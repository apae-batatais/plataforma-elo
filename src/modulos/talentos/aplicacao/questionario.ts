/**
 * Questionário de fit cultural de um cargo e aderência (T2). Prepara o que a T3 usa quando houver vaga.
 * Só entra pergunta ativa, de característica ativa e ligada ao cargo (regra 14): questionário novo nunca
 * traz o que foi desativado. O nível esperado do cargo NUNCA sai daqui para o candidato.
 */
import { lerTabelas, type Planilhas } from '@/nucleo/armazenamento/tabela';
import { Cargos, Caracteristicas, CaracteristicasCargo, PerguntasFit } from '../dados/tabelas';
import { calcularAderencia, type AderenciaDaCaracteristica, type NivelEsperado, type RespostaDeFit } from '../dominio/aderencia';

export interface PerguntaDoQuestionario {
  id: string;
  caracteristicaId: string;
  texto: string;
  escalaMax: number;
}

/** Só o que o candidato pode ver: o texto da pergunta e a escala, na ordem de cadastro. */
export async function questionarioDoCargo(p: Planilhas, cargoId: string): Promise<PerguntaDoQuestionario[]> {
  const [cargos, caracteristicas, ligacoes, perguntas] = await lerTabelas(p, [Cargos, Caracteristicas, CaracteristicasCargo, PerguntasFit] as const);
  if (!cargos.porId(cargoId)?.ativo) return [];
  const doCargo = new Set(
    ligacoes
      .ativos()
      .filter((l) => l.cargo_id === cargoId)
      .map((l) => l.caracteristica_id)
      .filter((id) => caracteristicas.porId(id)?.ativo),
  );
  return perguntas
    .ativos()
    .filter((q) => doCargo.has(q.caracteristica_id))
    .map((q) => ({ id: q.id, caracteristicaId: q.caracteristica_id, texto: q.texto, escalaMax: Number(q.escala_max) }));
}

/** Níveis esperados hoje no cargo (só características ativas). Uso interno da camada de gestão. */
export async function niveisEsperadosDoCargo(p: Planilhas, cargoId: string): Promise<NivelEsperado[]> {
  const [caracteristicas, ligacoes] = await lerTabelas(p, [Caracteristicas, CaracteristicasCargo] as const);
  return ligacoes
    .ativos()
    .filter((l) => l.cargo_id === cargoId && caracteristicas.porId(l.caracteristica_id)?.ativo)
    .map((l) => ({ caracteristicaId: l.caracteristica_id, nivel: Number(l.nivel_esperado) }));
}

/** Aderência do candidato ao cargo, por característica (só a faixa). As respostas vêm em memória; a T3 as guarda. */
export async function aderenciaAoCargo(p: Planilhas, cargoId: string, respostas: readonly { perguntaId: string; valor: number }[]): Promise<AderenciaDaCaracteristica[]> {
  const [perguntas] = await lerTabelas(p, [PerguntasFit] as const);
  const porPergunta = new Map(perguntas.todos().map((q) => [q.id, q.caracteristica_id]));
  const respostasPorCaracteristica: RespostaDeFit[] = respostas.flatMap((r) => {
    const caracteristicaId = porPergunta.get(r.perguntaId);
    return caracteristicaId ? [{ caracteristicaId, valor: r.valor }] : [];
  });
  return calcularAderencia(await niveisEsperadosDoCargo(p, cargoId), respostasPorCaracteristica);
}
