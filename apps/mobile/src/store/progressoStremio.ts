import { create } from 'zustand';
import { gravar, ler } from './persistido';

const CHAVE = 'stremio:progresso:v1';
const MAXIMO = 200;

/** Onde a pessoa parou num vídeo de add-on (o add-on não guarda isso). */
export type Progresso = {
  videoId: string;
  /** Item (filme ou série) a que o vídeo pertence, para abrir de novo. */
  metaId: string;
  tipo: string;
  addonId: string;
  nome: string;
  /** "T1E3" etc. */
  rotulo?: string;
  imagem?: string;
  posicao: number;
  duracao: number;
  atualizadoEm: number;
};

type Estado = {
  itens: Record<string, Progresso>;
  carregar: () => Promise<void>;
  salvar: (p: Omit<Progresso, 'atualizadoEm'>) => void;
};

export const useProgressoStremio = create<Estado>((set, get) => ({
  itens: {},
  carregar: async () => set({ itens: await ler<Record<string, Progresso>>(CHAVE, {}) }),
  salvar: (p) => {
    const terminou = p.duracao > 0 && p.posicao > p.duracao - 30;
    const itens = { ...get().itens, [p.videoId]: { ...p, posicao: terminou ? 0 : p.posicao, atualizadoEm: Date.now() } };
    // Guarda só os mais recentes.
    const ordem = Object.values(itens).sort((a, b) => b.atualizadoEm - a.atualizadoEm);
    const final = Object.fromEntries(ordem.slice(0, MAXIMO).map((x) => [x.videoId, x]));
    set({ itens: final });
    gravar(CHAVE, final);
  },
}));
