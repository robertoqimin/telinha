import * as ScreenOrientation from 'expo-screen-orientation';
import { Accelerometer } from 'expo-sensors';
import { useCallback, useEffect, useRef } from 'react';
import { Dimensions, Platform } from 'react-native';

type Posicao = 'retrato' | 'paisagem';

// ActivityInfo.SCREEN_ORIENTATION_USER: gira só se a rotação automática do celular estiver ligada
// e nunca fica de cabeça para baixo.
const USER_ANDROID = 2;

/** Rotação do app inteiro: segue a configuração do celular, sem ficar de cabeça para baixo. */
export function rotacaoDoSistema() {
  if (Platform.OS === 'android') {
    return ScreenOrientation.lockPlatformAsync({ screenOrientationConstantAndroid: USER_ANDROID });
  }
  // No iPhone o padrão já segue a trava de rotação e não usa a posição de cabeça para baixo.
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

const posicaoDaTela = (): Posicao => {
  const { width, height } = Dimensions.get('window');
  return width > height ? 'paisagem' : 'retrato';
};

/**
 * Descoberto na primeira vez que a trava é solta: com a rotação automática desligada,
 * a tela voltaria para a posição do sistema, então a trava do botão fica até sair do player.
 */
let rotacaoAutomaticaDesligada = false;

/**
 * Botão de tela cheia do player.
 * Força deitar (ou ficar em pé). Com a rotação automática ligada, quando a pessoa gira o celular
 * para essa mesma posição a trava sai e o vídeo volta a girar sozinho (como no YouTube).
 * Com ela desligada, a posição escolhida fica até sair do player.
 */
export function useRotacaoDoPlayer(paisagem: boolean) {
  const sensor = useRef<{ remove: () => void } | null>(null);

  const pararSensor = useCallback(() => {
    sensor.current?.remove();
    sensor.current = null;
  }, []);

  useEffect(
    () => () => {
      pararSensor();
      rotacaoDoSistema().catch(() => {});
    },
    [pararSensor],
  );

  return useCallback(async () => {
    const alvo: Posicao = paisagem ? 'retrato' : 'paisagem';
    const trava =
      alvo === 'paisagem' ? ScreenOrientation.OrientationLock.LANDSCAPE : ScreenOrientation.OrientationLock.PORTRAIT_UP;
    pararSensor();
    await ScreenOrientation.lockAsync(trava).catch(() => {});
    if (rotacaoAutomaticaDesligada) return;
    if (!(await Accelerometer.isAvailableAsync().catch(() => false))) return;

    // Espera o celular sair da posição antiga e chegar na nova antes de soltar a trava.
    let saiu = false;
    Accelerometer.setUpdateInterval(250);
    sensor.current = Accelerometer.addListener(({ x, y }) => {
      const fisica = posicaoFisica(x, y);
      if (fisica && fisica !== alvo) saiu = true;
      if (fisica !== alvo || !saiu) return;
      pararSensor();
      rotacaoDoSistema()
        .then(() => new Promise((r) => setTimeout(r, 700)))
        .then(() => {
          // A tela não ficou na posição em que o celular está: a rotação automática está desligada.
          if (posicaoDaTela() !== alvo) {
            rotacaoAutomaticaDesligada = true;
            return ScreenOrientation.lockAsync(trava);
          }
        })
        .catch(() => {});
    });
  }, [paisagem, pararSensor]);
}

/** Ícone e rótulo do botão de tela cheia: no celular, segue a posição da tela. */
export function useBotaoTelaCheia(paisagem: boolean) {
  return paisagem
    ? ({ icone: 'contract', rotulo: 'Voltar para retrato' } as const)
    : ({ icone: 'expand', rotulo: 'Tela cheia deitada' } as const);
}
