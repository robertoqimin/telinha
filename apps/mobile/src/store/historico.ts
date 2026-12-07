import { create } from 'zustand';
import { HistoricoItem } from '@telinha/core/types';
import { gravar, ler } from './persistido';

const CHAVE = 'historico:v1';
const MAXIMO = 20;

type Estado = {
  /** Do mais recente para o mais antigo, sem repetição. */
  itens: HistoricoItem[];
  carregar: () => Promise<void>;
  registrar: (tipo: HistoricoItem['tipo'], refId: string, posicao?: number) => void;
  remover: (refId: string) => void;
  limpar: () => void;
};

export const useHistorico = create<Estado>((set, get) => ({
  itens: [],

  carregar: async () => {
    set({ itens: await ler<HistoricoItem[]>(CHAVE, []) });
  },

  registrar: (tipo, refId, posicao) => {
    const item: HistoricoItem = { tipo, refId, assistidoEm: Date.now(), posicao };
    const itens = [item, ...get().itens.filter((i) => i.refId !== refId)].slice(0, MAXIMO);
    set({ itens });
    gravar(CHAVE, itens);
  },

  remover: (refId) => {
    const itens = get().itens.filter((i) => i.refId !== refId);
    set({ itens });
    gravar(CHAVE, itens);
  },

  limpar: () => {
    set({ itens: [] });
    gravar(CHAVE, []);
  },
}));
