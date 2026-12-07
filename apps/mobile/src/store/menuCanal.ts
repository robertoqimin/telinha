import * as Haptics from 'expo-haptics';
import { create } from 'zustand';
import { Channel } from '@telinha/core/types';

type Estado = {
  canal?: Channel;
  /** Abre o player do jeito da tela de origem (mantém a fila para deslizar). */
  assistir?: () => void;
  fechar: () => void;
};

/** Menu com as informações e a programação do canal, aberto com toque longo nas listas. */
export const useMenuCanal = create<Estado>((set) => ({
  fechar: () => set({ canal: undefined, assistir: undefined }),
}));

export function abrirMenuCanal(canal: Channel, assistir: () => void) {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  useMenuCanal.setState({ canal, assistir });
}
