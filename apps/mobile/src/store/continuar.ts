import { create } from 'zustand';
import { gravar, ler } from './persistido';

const CHAVE = 'continuar:v1';
const MAXIMO = 60;
/** Perto do fim: o filme sai da lista; na série, ela continua (o próximo episódio vem depois). */
const FIM_S = 30;

/**
 * Um filme ou uma série que a pessoa começou num servidor ou add-on.
 * Série guarda só o último episódio visto: aparece uma vez em "Continuar", com o nome e a capa dela.
 */
export type Continuar = {
  /** `${fonteId}|${metaId}` */
  chave: string;
  fonte: 'jellyfin' | 'stremio';
  /** Id do servidor ou do add-on. */
  fonteId: string;
  /** Filme ou série (no Jellyfin, o id da série; no Stremio, o id do item). */
  metaId: string;
  tipo: 'serie' | 'filme';
  nome: string;
  /** Capa em pé e imagem larga (16:9). */
  poster?: string;
  fundo?: string;
  /** Episódio ou filme que estava tocando. */
  videoId: string;
  /** "T1E3"; vazio em filmes. */
  rotulo?: string;
  tituloVideo?: string;
  posicao: number;
  duracao: number;
  atualizadoEm: number;
  /** Stremio: de onde veio o link, para achar o mesmo de novo. */
  link?: { addonId: string; nome?: string; bingeGroup?: string };
};

type Estado = {
  itens: Continuar[];
  carregar: () => Promise<void>;
  registrar: (c: Omit<Continuar, 'chave' | 'atualizadoEm'>) => void;
  remover: (chave: string) => void;
  /** Esvazia a lista (Ajustes → Limpar "Continuar assistindo"). */
  limpar: () => void;
  /** Some com tudo de uma fonte (ex.: servidor removido). */
  removerFonte: (fonteId: string) => void;
};

export const useContinuar = create<Estado>((set, get) => ({
  itens: [],
  carregar: async () => set({ itens: await ler<Continuar[]>(CHAVE, []) }),

  registrar: (c) => {
    const chave = `${c.fonteId}|${c.metaId}`;
    const terminouFilme = c.tipo === 'filme' && c.duracao > 0 && c.posicao > c.duracao - FIM_S;
    const resto = get().itens.filter((i) => i.chave !== chave);
    const itens = terminouFilme ? resto : [{ ...c, chave, atualizadoEm: Date.now() }, ...resto].slice(0, MAXIMO);
    set({ itens });
    gravar(CHAVE, itens);
  },

  remover: (chave) => {
    const itens = get().itens.filter((i) => i.chave !== chave);
    set({ itens });
    gravar(CHAVE, itens);
  },

  limpar: () => {
    set({ itens: [] });
    gravar(CHAVE, []);
  },

  removerFonte: (fonteId) => {
    const itens = get().itens.filter((i) => i.fonteId !== fonteId);
    set({ itens });
    gravar(CHAVE, itens);
  },
}));

export function progressoDe(c: Continuar) {
  return c.duracao > 0 ? Math.min(1, c.posicao / c.duracao) : 0;
}

/** "T1E3 · faltam 12 min" */
export function legendaDe(c: Continuar) {
  const faltam = c.duracao > 0 ? Math.max(0, c.duracao - c.posicao) : 0;
  const tempo = faltam > 60 ? `faltam ${Math.round(faltam / 60)} min` : faltam > 0 ? 'quase no fim' : '';
  return [c.rotulo, tempo].filter(Boolean).join(' · ');
}
