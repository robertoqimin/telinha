import * as ScreenOrientation from 'expo-screen-orientation';
import { Accelerometer } from 'expo-sensors';
import { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';

type Posicao = 'retrato' | 'paisagem';

// ActivityInfo.SCREEN_ORIENTATION_SENSOR: gira pelo sensor (sem ficar de cabeça para baixo),
// mesmo com a rotação automática do Android desligada, como nos apps de vídeo.
const SENSOR_ANDROID = 4;

/** Deixa o vídeo seguir o sensor do celular. */
function girarLivre() {
  if (Platform.OS === 'android') {
    return ScreenOrientation.lockPlatformAsync({ screenOrientationConstantAndroid: SENSOR_ANDROID });
  }
  return ScreenOrientation.unlockAsync();
}

/** Como o celular está sendo segurado, pelo acelerômetro (em pé, deitado ou indefinido). */
function posicaoFisica(x: number, y: number): Posicao | null {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  if (ax > 0.6 && ax > ay * 1.3) return 'paisagem';
  if (ay > 0.6 && ay > ax * 1.3) return 'retrato';
  return null;
}

/**
 * Rotação do player.
 * - O vídeo gira sozinho com o celular.
 * - O botão de tela cheia força deitar (ou ficar em pé). Assim que a pessoa gira o celular
 *   para essa mesma posição, a trava sai e a rotação automática volta (como no YouTube).
 * - Ao sair do player, o app volta a seguir a configuração do sistema.
 */
export function useRotacaoDoPlayer(paisagem: boolean) {
  const sensor = useRef<{ remove: () => void } | null>(null);

  const pararSensor = useCallback(() => {
    sensor.current?.remove();
    sensor.current = null;
  }, []);

  useEffect(() => {
    girarLivre().catch(() => {});
    return () => {
      pararSensor();
      ScreenOrientation.unlockAsync().catch(() => {});
    };
  }, [pararSensor]);

  return useCallback(async () => {
    const alvo: Posicao = paisagem ? 'retrato' : 'paisagem';
    pararSensor();
    await ScreenOrientation.lockAsync(
      alvo === 'paisagem' ? ScreenOrientation.OrientationLock.LANDSCAPE : ScreenOrientation.OrientationLock.PORTRAIT_UP,
    ).catch(() => {});
    if (!(await Accelerometer.isAvailableAsync().catch(() => false))) return;

    // Espera o celular sair da posição antiga e chegar na nova antes de soltar a trava.
    let saiu = false;
    Accelerometer.setUpdateInterval(250);
    sensor.current = Accelerometer.addListener(({ x, y }) => {
      const fisica = posicaoFisica(x, y);
      if (fisica && fisica !== alvo) saiu = true;
      if (fisica === alvo && saiu) {
        pararSensor();
        girarLivre().catch(() => {});
      }
    });
  }, [paisagem, pararSensor]);
}
