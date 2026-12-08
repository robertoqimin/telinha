import { useWindowDimensions } from 'react-native';

/**
 * Largura útil das telas das abas. Hoje é a janela inteira (no computador as abas ficam
 * numa barra no topo); as grades usam este hook para não depender de onde as abas ficam.
 */
export function useLarguraDoConteudo() {
  return useWindowDimensions().width;
}
