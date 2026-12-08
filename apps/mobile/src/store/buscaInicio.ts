import { create } from 'zustand';

/**
 * Texto da busca geral da Início. Fica fora da tela porque no computador o campo está na
 * barra superior, e a Início só mostra os resultados.
 */
export const useBuscaInicio = create<{ texto: string; definir: (texto: string) => void }>((set) => ({
  texto: '',
  definir: (texto) => set({ texto }),
}));
