import { useFocusEffect } from 'expo-router';
import { VideoPlayer } from 'expo-video';
import { useCallback } from 'react';

/** Pausa quando outra tela fica por cima, para nunca tocarem dois áudios juntos. */
export function usePausarForaDeFoco(player: VideoPlayer) {
  useFocusEffect(
    useCallback(() => {
      return () => {
        try {
          player.pause();
        } catch {
          // O player já pode ter sido liberado ao fechar a tela.
        }
      };
    }, [player]),
  );
}
