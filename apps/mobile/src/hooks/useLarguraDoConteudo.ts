import { useWindowDimensions } from 'react-native';
import { LARGURA_BARRA_LATERAL, temBarraLateral } from '../tamanhos';

/** Largura útil das telas das abas: a janela menos a barra lateral, quando ela aparece (computador). */
export function useLarguraDoConteudo() {
  const { width } = useWindowDimensions();
  return temBarraLateral(width) ? width - LARGURA_BARRA_LATERAL : width;
}
