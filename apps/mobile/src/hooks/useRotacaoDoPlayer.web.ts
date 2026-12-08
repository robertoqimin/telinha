// Versão web/desktop de useRotacaoDoPlayer.ts. No computador não há rotação nem acelerômetro:
// o botão de tela cheia do player liga e desliga a tela cheia da janela.
import { useCallback } from 'react';

export function rotacaoDoSistema() {
  return Promise.resolve();
}

export function useRotacaoDoPlayer(_paisagem: boolean) {
  return useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {}
  }, []);
}
