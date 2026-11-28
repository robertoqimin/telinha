import * as Haptics from 'expo-haptics';
import { create } from 'zustand';
import { Channel } from '../types';

/** Onde o menu foi aberto: nas listas (layout raiz) ou por cima do player. */
export type OrigemMenu = 'lista' | 'player';

type Estado = {
  canal?: Channel;
  origem: OrigemMenu;
  /** Abre o player do jeito da tela de origem (mantém a fila para deslizar). Sem ele, o botão some. */
  assistir?: () => void;
  fechar: () => void;
};

/** Menu com as informações e a programação do canal, aberto com toque longo. */
export const useMenuCanal = create<Estado>((set) => ({
  origem: 'lista',
  fechar: () => set({ canal: undefined, assistir: undefined }),
}));

export function abrirMenuCanal(canal: Channel, assistir?: () => void, origem: OrigemMenu = 'lista') {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  useMenuCanal.setState({ canal, assistir, origem });
}
