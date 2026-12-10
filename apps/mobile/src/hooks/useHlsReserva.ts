// Plano B para canais que o player não mostra. Só existe no desktop: ver useHlsReserva.web.ts.
// No celular o player nativo já toca HEVC e os demais formatos dos canais.

export type EstadoHlsReserva = 'parado' | 'tentando' | 'tocando' | 'falhou';

export type HlsReserva = {
  estado: EstadoHlsReserva;
  /** Liga o plano B para o link atual. false quando não dá (celular, ou já tentado neste link). */
  tentar: () => boolean;
  /** Esquece as tentativas: o próximo tentar() vale de novo (ex.: botão "Tentar de novo"). */
  recomecar: () => void;
};

export function useHlsReserva(
  _url: string,
  _headers: Record<string, string> | undefined,
  _aoFalhar: () => void,
): HlsReserva {
  return { estado: 'parado', tentar: () => false, recomecar: () => {} };
}
