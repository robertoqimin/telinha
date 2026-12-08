// Ajustes da página no navegador/desktop que o React Native não controla:
// barras de rolagem e controles do navegador no tema do app (claro/escuro), barras finas
// e a roda do mouse rolando as faixas horizontais (pôsteres, chips).
import { useEffect } from 'react';
import { cores, type Esquema } from '../theme';

const ESTILO = `
* { scrollbar-width: thin; }
`;

let estiloInserido = false;

/** Faixa horizontal debaixo do mouse que ainda pode andar para esse lado. */
function faixaQueRola(alvo: EventTarget | null, passo: number) {
  for (let el = alvo instanceof HTMLElement ? alvo : null; el; el = el.parentElement) {
    if (el.scrollWidth <= el.clientWidth + 1) continue;
    const { overflowX } = getComputedStyle(el);
    if (overflowX !== 'auto' && overflowX !== 'scroll') continue;
    const fim = el.scrollWidth - el.clientWidth;
    return (passo > 0 && el.scrollLeft < fim - 1) || (passo < 0 && el.scrollLeft > 0) ? el : null;
  }
  return null;
}

/**
 * Mouse comum só tem roda vertical: em cima de uma faixa horizontal, ela anda para o lado.
 * Na ponta da faixa (ou com Shift, ou no touchpad, que já rola de lado) a página rola como sempre.
 */
function rodaNasFaixas(e: WheelEvent) {
  if (e.shiftKey || e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
  const faixa = faixaQueRola(e.target, e.deltaY);
  if (!faixa) return;
  e.preventDefault();
  faixa.scrollLeft += e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY;
}

export function useEstiloDaJanela(esquema: Esquema) {
  useEffect(() => {
    if (!estiloInserido) {
      estiloInserido = true;
      const tag = document.createElement('style');
      tag.textContent = ESTILO;
      document.head.appendChild(tag);
      document.addEventListener('wheel', rodaNasFaixas, { passive: false });
    }
    document.documentElement.style.colorScheme = esquema === 'claro' ? 'light' : 'dark';
    document.body.style.backgroundColor = cores.fundo;
  }, [esquema]);
}
