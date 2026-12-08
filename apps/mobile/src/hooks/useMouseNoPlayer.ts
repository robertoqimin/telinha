import { useRef } from 'react';
import type { PointerEvent } from 'react-native';

/** Intervalo mínimo entre dois "mexeu o mouse", para não redesenhar o player a cada pixel. */
const INTERVALO_MS = 400;

/**
 * Mexer o mouse sobre o vídeo mostra os controles (e reinicia o tempo até sumirem), como nos
 * players de computador. Só o mouse: no toque, quem mostra os controles continua sendo o toque.
 * Com os controles escondidos, a seta do mouse também some (no computador).
 */
export function useMouseNoPlayer(mostrarControles: () => void, visiveis: boolean) {
  const ultimo = useRef(0);
  return {
    onPointerMove: (e: PointerEvent) => {
      if (e.nativeEvent.pointerType !== 'mouse') return;
      const agora = Date.now();
      if (visiveis && agora - ultimo.current < INTERVALO_MS) return;
      ultimo.current = agora;
      mostrarControles();
    },
    estilo: visiveis ? undefined : ({ cursor: 'none' } as const),
  };
}
