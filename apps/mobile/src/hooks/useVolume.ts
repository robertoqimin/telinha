import { useEvent } from 'expo';
import type { VideoPlayer } from 'expo-video';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { usePreferenciasPlayer } from '../store/preferenciasPlayer';

/** Quanto ↑ e ↓ (e a roda do mouse) mudam o volume de cada vez. */
export const PASSO_VOLUME = 0.05;

// Fora do hook: a regra de hooks não deixa alterar o objeto devolvido por um hook.
function aplicar(player: VideoPlayer, volume: number, mudo: boolean) {
  player.volume = volume;
  player.muted = mudo;
}
function silenciar(player: VideoPlayer, mudo: boolean) {
  player.muted = mudo;
}

/**
 * Volume e som do player. No computador o volume vai de 0 a 100% e fica guardado entre um vídeo
 * e outro; no celular quem manda no volume são os botões do aparelho, e só o "tirar o som" vale.
 */
export function useVolume(player: VideoPlayer) {
  const { volume } = useEvent(player, 'volumeChange', { volume: player.volume });
  const { muted } = useEvent(player, 'mutedChange', { muted: player.muted });

  // Começa no volume guardado. As preferências carregam sem esperar o player, então o guardado
  // pode chegar depois dele: vale também nessa hora. Mexer no volume grava o mesmo valor que já
  // está no player, então isto não briga com a pessoa.
  const guardado = usePreferenciasPlayer((s) => s.volume);
  useEffect(() => {
    if (Platform.OS !== 'web' || guardado === undefined || guardado <= 0) return;
    aplicar(player, Math.min(1, guardado), player.muted);
  }, [player, guardado]);

  function mudar(novo: number) {
    const v = Math.round(Math.min(1, Math.max(0, novo)) * 100) / 100;
    // Arrastar até o zero é tirar o som; o volume guardado fica o último que dava para ouvir,
    // senão o próximo vídeo começaria mudo sem a pessoa entender por quê.
    if (v === 0) return silenciar(player, true);
    aplicar(player, v, false);
    usePreferenciasPlayer.getState().definir({ volume: v });
  }

  return {
    /** O que está valendo agora (0 com o som tirado). */
    nivel: muted ? 0 : volume,
    mudo: muted || volume === 0,
    mudar,
    // Com o som tirado, ↑ volta a tocar a partir do volume de antes; ↓ deixa mudo.
    subir: () => mudar(volume + PASSO_VOLUME),
    descer: () => {
      if (!muted) mudar(volume - PASSO_VOLUME);
    },
    alternarMudo: () => {
      // Tirar o mudo com o volume em zero não faria som nenhum: volta para um nível audível.
      if (muted && volume === 0) return aplicar(player, 0.5, false);
      silenciar(player, !muted);
    },
  };
}

export type Volume = ReturnType<typeof useVolume>;

/** Ícone do alto-falante para o nível atual. */
export function iconeVolume(nivel: number) {
  if (nivel === 0) return 'volume-mute' as const;
  if (nivel < 0.34) return 'volume-low' as const;
  if (nivel < 0.67) return 'volume-medium' as const;
  return 'volume-high' as const;
}
