import { ESTRUTURA_DOS_MODULOS } from './registro-modulos';

/** Códigos dos perfis que os módulos declaram (fixos, como os do Núcleo). */
export const fixosDosModulos = (): string[] => (ESTRUTURA_DOS_MODULOS.perfis ?? []).map((x) => x.codigo);
