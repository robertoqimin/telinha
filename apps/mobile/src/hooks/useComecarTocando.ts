import { useFocusEffect } from 'expo-router';
import { VideoPlayer } from 'expo-video';
import { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';

/**
 * Na web (e no desktop), o `play()` do setup do `useVideoPlayer` não faz nada: ele só chega aos
 * `<video>` já montados, e o VideoView ainda não montou o dele. Toca de novo depois de montar e,
 * por garantia, na primeira vez que o vídeo fica pronto — mas só se a tela do player estiver na
 * frente: se a pessoa já saiu dela, o vídeo não começa escondido.
 */
export function useComecarTocando(player: VideoPlayer) {
  const naFrente = useRef(true);
  useFocusEffect(
    useCallback(() => {
      naFrente.current = true;
      return () => {
        naFrente.current = false;
      };
    }, []),
  );

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    // O efeito do VideoView (filho) roda antes deste, então o <video> normalmente já está lá.
    if (naFrente.current) player.play();
    let pronto = false;
    const assinatura = player.addListener('statusChange', ({ status }) => {
      if (status !== 'readyToPlay' || pronto) return;
      pronto = true;
      if (naFrente.current && !player.playing) player.play();
    });
    return () => assinatura.remove();
  }, [player]);
}
