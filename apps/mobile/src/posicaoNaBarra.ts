import type { GestureResponderEvent } from 'react-native';

/**
 * Segundos correspondentes ao ponto tocado/clicado na barra de tempo do player, ou null se não der
 * para saber. Na web o evento do clique pode vir sem `locationX`; aí a posição sai de `clientX` e da
 * caixa da barra. Duração desconhecida (0, NaN ou infinita, como em transmissões ao vivo) não tem onde pular.
 */
export function segundosNaBarra(e: GestureResponderEvent, largura: number, duracao: number): number | null {
  if (!(largura > 0) || !Number.isFinite(duracao) || duracao <= 0) return null;
  const evento = e.nativeEvent as unknown as { locationX?: number; clientX?: number };
  let x = evento.locationX;
  if (!Number.isFinite(x)) {
    const barra = e.currentTarget as unknown as { getBoundingClientRect?: () => { left: number } } | null;
    if (barra?.getBoundingClientRect && Number.isFinite(evento.clientX)) x = evento.clientX! - barra.getBoundingClientRect().left;
  }
  if (x == null || !Number.isFinite(x)) return null;
  return Math.min(duracao, Math.max(0, (x / largura) * duracao));
}
