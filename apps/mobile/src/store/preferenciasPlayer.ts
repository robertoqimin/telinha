import { create } from 'zustand';
import { gravar, ler } from './persistido';

const CHAVE = 'player:preferencias:v1';

export type TamanhoLegenda = 'P' | 'M' | 'G';

/** Limite de qualidade nos dados móveis: altura máxima do vídeo, ou sem limite. */
export type QualidadeDadosMoveis = 'sem-limite' | '720' | '480' | '360';

/** Padrão que economiza dados sem deixar a imagem ruim num celular. */
export const QUALIDADE_DADOS_MOVEIS_PADRAO: QualidadeDadosMoveis = '480';

type Preferencias = {
  /** Idioma da última legenda escolhida ("pt", "en"…); 'desligada' quando a pessoa tirou a legenda. */
  idiomaLegenda?: string;
  tamanhoLegenda: TamanhoLegenda;
  /** Volume dos players (0 a 1). Fica guardado para o próximo vídeo começar na mesma altura. */
  volume?: number;
  /** Até que qualidade os vídeos tocam quando o aparelho está nos dados móveis. */
  qualidadeDadosMoveis?: QualidadeDadosMoveis;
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
    const { idiomaLegenda, tamanhoLegenda, volume, qualidadeDadosMoveis } = get();
    gravar(CHAVE, { idiomaLegenda, tamanhoLegenda, volume, qualidadeDadosMoveis });
  },
}));

export const TAMANHOS_LEGENDA: Record<TamanhoLegenda, number> = { P: 15, M: 19, G: 25 };
