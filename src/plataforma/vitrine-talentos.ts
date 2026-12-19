/**
 * Quando a Rede mostra o link "Abrir a vitrine de vagas" (ADR-052, entrega 1 de 3 da #424): só para instituição ativa
 * cujo plano inclui o Talentos. Sem assinatura (isenta), todos os apps estão liberados (ADR-048).
 */
import { appsLiberados, type Complemento, type Plano } from '@/nucleo/rede/planos';

export function vitrineDisponivel(situacao: string, assinatura?: { plano: Plano; complementos: readonly Complemento[] } | null): boolean {
  if (situacao !== 'ativa') return false;
  return !assinatura || appsLiberados(assinatura.plano, assinatura.complementos).includes('talentos');
}
