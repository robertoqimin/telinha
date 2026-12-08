// No celular os menus e avisos sobem de baixo, como uma folha. No computador (janela larga)
// eles viram uma janela no meio da tela, sem a alça de arrastar.
import { useWindowDimensions, type ViewStyle } from 'react-native';
import { temBarraSuperior } from '../tamanhos';

export function useFolhaCentral() {
  return temBarraSuperior(useWindowDimensions().width);
}

export const FOLHA_CENTRAL: { fundo: ViewStyle; folha: ViewStyle } = {
  fundo: { justifyContent: 'center', alignItems: 'center', padding: 32 },
  folha: { borderRadius: 16, paddingTop: 20, paddingBottom: 20 },
};
