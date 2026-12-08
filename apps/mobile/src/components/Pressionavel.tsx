import type { ComponentProps } from 'react';
import { Platform, Pressable } from 'react-native';

/**
 * Pressable que, no computador, também abre o "toque longo" com o botão direito do mouse.
 * No celular é o Pressable de sempre. (No React 19 o ref chega como prop normal.)
 */
export function Pressionavel(props: ComponentProps<typeof Pressable>) {
  const { onLongPress } = props;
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
  return <Pressable {...props} {...botaoDireito} />;
}
