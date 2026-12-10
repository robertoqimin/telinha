// Atalhos de teclado do player no computador. A versão do celular (useAtalhos.ts) recebe as teclas
// do teclado físico e do controle remoto pelo módulo nativo.
import { useEffect, useRef } from 'react';

import type { Atalhos } from './useAtalhos';

export type { Atalhos };

/**
 * Liga as teclas enquanto a tela está aberta. As chaves são `KeyboardEvent.key` em minúsculas
 * (" ", "arrowleft", "escape", "f"...). Ignora o que é digitado em campos de texto e combinações com Ctrl/Alt/⌘.
 */
export function useAtalhos(atalhos: Atalhos) {
  // Sempre o mapa mais novo, sem trocar o listener a cada render.
  const atual = useRef(atalhos);
  useEffect(() => {
    atual.current = atalhos;
  });

  useEffect(() => {
    function aoApertar(e: KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const alvo = e.target as HTMLElement | null;
      if (alvo && (alvo.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName))) return;
      // Com um menu ou aviso aberto por cima (Modal), as teclas são dele: o Esc fecha o menu, não o player.
      if (document.querySelector('[aria-modal="true"]')) return;
      const tecla = e.key.toLowerCase();
      // Em tela cheia o Esc é do navegador (sai da tela cheia); não fecha o player junto.
      if (tecla === 'escape' && document.fullscreenElement) return;
      const acao = atual.current[tecla];
      if (!acao) return;
      // Antes do botão focado: espaço não "clica" o último botão usado além de pausar.
      e.preventDefault();
      e.stopPropagation();
      acao();
    }
    window.addEventListener('keydown', aoApertar, true);
    return () => window.removeEventListener('keydown', aoApertar, true);
  }, []);
}
