import { create } from 'zustand';
import { gravar, ler } from './persistido';

const CHAVE = 'player:preferencias:v1';

export type TamanhoLegenda = 'P' | 'M' | 'G';

type Preferencias = {
  /** Idioma da última legenda escolhida ("pt", "en"…); 'desligada' quando a pessoa tirou a legenda. */
  idiomaLegenda?: string;
  tamanhoLegenda: TamanhoLegenda;
  /** Volume dos players (0 a 1). Fica guardado para o próximo vídeo começar na mesma altura. */
  volume?: number;
};

type Estado = Preferencias & {
  carregar: () => Promise<void>;
  definir: (p: Partial<Preferencias>) => void;
};

export const usePreferenciasPlayer = create<Estado>((set, get) => ({
  tamanhoLegenda: 'M',
  carregar: async () => set(await ler<Preferencias>(CHAVE, { tamanhoLegenda: 'M' })),
  definir: (p) => {
    set(p);
    const { idiomaLegenda, tamanhoLegenda, volume } = get();
    gravar(CHAVE, { idiomaLegenda, tamanhoLegenda, volume });
  },
}));

export const TAMANHOS_LEGENDA: Record<TamanhoLegenda, number> = { P: 15, M: 19, G: 25 };
