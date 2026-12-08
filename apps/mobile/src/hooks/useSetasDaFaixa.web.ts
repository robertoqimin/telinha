// Setas ‹ › das faixas horizontais no computador, onde o mouse não arrasta a faixa para o lado.
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

import type { SetasDaFaixa } from './useSetasDaFaixa';

/** A lista que rola de lado dentro da faixa (o FlatList/ScrollView horizontal vira uma div com overflow-x). */
function listaDentro(raiz: HTMLElement) {
  for (const el of raiz.querySelectorAll<HTMLElement>('div')) {
    const { overflowX } = getComputedStyle(el);
    if (overflowX === 'auto' || overflowX === 'scroll') return el;
  }
  return null;
}

export function useSetasDaFaixa(faixa: RefObject<unknown>): SetasDaFaixa {
  const lista = useRef<HTMLElement | null>(null);
  const [estado, setEstado] = useState({ voltar: false, avancar: false });

  useEffect(() => {
    const raiz = faixa.current as unknown as HTMLElement | null;
    if (!raiz) return;
    let desligar = () => {};

    function ligar(el: HTMLElement) {
      lista.current = el;
      const medir = () => {
        const fim = el.scrollWidth - el.clientWidth;
        const novo = { voltar: el.scrollLeft > 1, avancar: el.scrollLeft < fim - 1 };
        setEstado((v) => (v.voltar === novo.voltar && v.avancar === novo.avancar ? v : novo));
      };
      medir();
      el.addEventListener('scroll', medir, { passive: true });
      // Itens que chegam depois (catálogos carregando) ou a janela mudando de tamanho.
      const observador = new ResizeObserver(medir);
      observador.observe(el);
      if (el.firstElementChild) observador.observe(el.firstElementChild);
      desligar = () => {
        el.removeEventListener('scroll', medir);
        observador.disconnect();
      };
    }

    // A lista pode aparecer depois (no lugar do esqueleto de carregamento) ou ser trocada.
    function procurar() {
      const el = listaDentro(raiz!);
      if (el === lista.current) return;
      desligar();
      desligar = () => {};
      lista.current = null;
      if (el) ligar(el);
      else setEstado({ voltar: false, avancar: false });
    }
    procurar();
    const mudancas = new MutationObserver(procurar);
    mudancas.observe(raiz, { childList: true, subtree: true });
    return () => {
      mudancas.disconnect();
      desligar();
    };
  }, [faixa]);

  const rolar = useCallback((lado: 1 | -1) => {
    const el = lista.current;
    if (el) el.scrollBy({ left: lado * el.clientWidth * 0.8, behavior: 'smooth' });
  }, []);

  return { ...estado, rolar };
}
