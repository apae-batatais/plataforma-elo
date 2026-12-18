import { bloqueioDoPlano } from '../../app-fora-do-plano';

/** App fora do plano da instituição: a rota mostra o aviso, sem dados (ADR-048). */
export default async function LayoutTalentosAdmin({ children }: { children: React.ReactNode }) {
  return (await bloqueioDoPlano('talentos')) ?? children;
}
