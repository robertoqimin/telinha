// Versão web/desktop de useRotacaoDoPlayer.ts. No computador não há rotação nem acelerômetro:
// o botão de tela cheia do player liga e desliga a tela cheia da janela.
import { useCallback, useSyncExternalStore } from 'react';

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

function assinar(avisar: () => void) {
  document.addEventListener('fullscreenchange', avisar);
  return () => document.removeEventListener('fullscreenchange', avisar);
}

/** Ícone e rótulo do botão de tela cheia: no computador, segue a tela cheia da janela (F11, Esc...). */
export function useBotaoTelaCheia(_paisagem: boolean) {
  const cheia = useSyncExternalStore(assinar, () => !!document.fullscreenElement, () => false);
  return cheia
    ? ({ icone: 'contract', rotulo: 'Sair da tela cheia' } as const)
    : ({ icone: 'expand', rotulo: 'Tela cheia' } as const);
}
