import { useRef } from 'react';
import { Platform, type PointerEvent, type ViewStyle } from 'react-native';

/** Intervalo mínimo entre dois "mexeu o mouse", para não redesenhar o player a cada pixel. */
const INTERVALO_MS = 400;

/**
 * Gestos de deslizar no vídeo (trocar de canal, abrir painéis). No computador, com mouse, ficam
 * desligados: arrastar o mouse sem querer trocava de canal. Lá quem faz isso são os botões e o teclado.
 */
export const GESTOS_NO_VIDEO =
  Platform.OS !== 'web' || !(typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches);

/**
 * Mexer o mouse sobre o vídeo mostra os controles (e reinicia o tempo até sumirem), como nos
 * players de computador. Só o mouse: no toque, quem mostra os controles continua sendo o toque.
 * Com os controles escondidos, a seta do mouse também some (no computador).
 * Clicar com o mouse no vídeo não mostra nem esconde os controles: quem cuida disso é o movimento.
 */
export function useMouseNoPlayer(mostrarControles: () => void, visiveis: boolean) {
  const ultimo = useRef(0);
  const cliqueDoMouse = useRef(false);
  return {
    onPointerMove: (e: PointerEvent) => {
      if (e.nativeEvent.pointerType !== 'mouse') return;
      const agora = Date.now();
      if (visiveis && agora - ultimo.current < INTERVALO_MS) return;
      ultimo.current = agora;
      mostrarControles();
    },
    onPointerDown: (e: PointerEvent) => {
      cliqueDoMouse.current = e.nativeEvent.pointerType === 'mouse';
    },
    /** O último toque no vídeo foi um clique do mouse. */
    foiCliqueDoMouse: () => cliqueDoMouse.current,
    estilo: visiveis ? undefined : ({ cursor: 'none' } as const),
    /**
     * Para o Pressable que cobre o vídeo: no web ele ganha a "mãozinha" sozinho, o que passa por
     * cima do cursor escondido. O clique do mouse ali não faz nada, então fica a seta normal.
     */
    estiloFundo: (visiveis ? { cursor: 'default' } : { cursor: 'none' }) as ViewStyle,
  };
}
