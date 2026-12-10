import { useState, type ComponentProps } from 'react';
import { Platform, Pressable, type PressableStateCallbackType, type StyleProp, type ViewStyle } from 'react-native';
import { cores } from '../theme';

type Props = ComponentProps<typeof Pressable>;

/**
 * Pressable dos cartões, chips e linhas.
 * - No computador, também abre o "toque longo" com o botão direito do mouse.
 * - No Android, com teclado físico ou controle remoto, mostra um contorno no item focado (as
 *   faixas rolam sozinhas até ele). Ao tocar na tela o Android não foca nada, então não aparece.
 * (No React 19 o ref chega como prop normal.)
 */
export function Pressionavel(props: Props) {
  const { onLongPress, onFocus, onBlur, style } = props;
  const [focado, setFocado] = useState(false);

  // O react-native-web repassa onContextMenu para o elemento, mas os tipos do React Native não o conhecem.
  const botaoDireito =
    Platform.OS === 'web' && onLongPress
      ? {
          onContextMenu: (e: { preventDefault: () => void }) => {
            e.preventDefault();
            onLongPress(e as never);
          },
        }
      : {};

  const foco: Partial<Props> =
    Platform.OS === 'web'
      ? {}
      : {
          onFocus: (e) => {
            setFocado(true);
            onFocus?.(e);
          },
          onBlur: (e) => {
            setFocado(false);
            onBlur?.(e);
          },
          style: (estado: PressableStateCallbackType): StyleProp<ViewStyle> => [
            typeof style === 'function' ? style(estado) : style,
            focado && { outlineWidth: 3, outlineColor: cores.destaque, outlineOffset: 2, outlineStyle: 'solid' },
          ],
        };

  return <Pressable {...props} {...botaoDireito} {...foco} />;
}
