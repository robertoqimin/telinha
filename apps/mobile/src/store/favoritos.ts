import * as Haptics from 'expo-haptics';
import { create } from 'zustand';
import { gravar, ler } from './persistido';

const CHAVE = 'favoritos:v1';

type Estado = {
  /** Ids dos canais favoritos, do mais recente para o mais antigo. */
  ids: string[];
  carregar: () => Promise<void>;
  alternar: (id: string) => boolean;
};

export const useFavoritos = create<Estado>((set, get) => ({
  ids: [],

  carregar: async () => {
    set({ ids: await ler<string[]>(CHAVE, []) });
  },

  /** Favorita ou desfavorita. Retorna true se ficou favorito. */
  alternar: (id) => {
    const atual = get().ids;
    const virouFavorito = !atual.includes(id);
    const ids = virouFavorito ? [id, ...atual] : atual.filter((x) => x !== id);
    set({ ids });
    gravar(CHAVE, ids);
    Haptics.impactAsync(virouFavorito ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    return virouFavorito;
  },
}));

export function useEhFavorito(id: string) {
  return useFavoritos((s) => s.ids.includes(id));
}
