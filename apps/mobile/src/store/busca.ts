import { useEffect } from 'react';
import { useWindowDimensions } from 'react-native';
import { create } from 'zustand';
import { temBarraSuperior } from '../tamanhos';

/**
 * Texto das buscas, um por aba ("inicio", "canais", "biblioteca").
 * Fica fora das telas porque no computador há um campo só, na barra superior, que busca na aba aberta.
 */
type EstadoBusca = {
  textos: Record<string, string>;
  /** Texto do campo da barra superior em cada aba que tem busca própria (ex.: "Buscar entre 255 canais"). */
  dicas: Record<string, string | undefined>;
  definir: (aba: string, texto: string) => void;
  definirDica: (aba: string, dica: string | undefined) => void;
};

export const useBusca = create<EstadoBusca>((set) => ({
  textos: {},
  dicas: {},
  definir: (aba, texto) => set((s) => ({ textos: { ...s.textos, [aba]: texto } })),
  definirDica: (aba, dica) => set((s) => ({ dicas: { ...s.dicas, [aba]: dica } })),
}));

/** Abas sem busca própria (ou sem dica registrada) buscam na Início. */
export const ABA_BUSCA_GERAL = 'inicio';
export const DICA_BUSCA_GERAL = 'Buscar canais, filmes e séries';

/**
 * Campo de busca de uma aba. No celular a tela mostra o próprio campo; no computador (`noTopo`)
 * a tela esconde o dela e registra a `dica`, e o campo da barra superior passa a buscar aqui.
 * Sem `dica` (ex.: uma fonte que não busca), a barra superior volta a fazer a busca geral.
 */
export function useCampoDeBusca(aba: string, dica?: string) {
  const noTopo = temBarraSuperior(useWindowDimensions().width);
  const texto = useBusca((s) => s.textos[aba] ?? '');
  const definir = useBusca((s) => s.definir);
  useEffect(() => {
    if (!noTopo || aba === ABA_BUSCA_GERAL) return;
    useBusca.getState().definirDica(aba, dica);
    return () => useBusca.getState().definirDica(aba, undefined);
  }, [aba, dica, noTopo]);
  return { noTopo, texto, setTexto: (novo: string) => definir(aba, novo) };
}
