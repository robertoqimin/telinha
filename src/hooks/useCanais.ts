import { useMemo } from 'react';
import { selecionarCanais, usePlaylists } from '../store/playlists';
import { Channel } from '../types';

/** Canais das listas ativas. Memoizado para não recriar o array a cada render. */
export function useCanais(): Channel[] {
  const playlists = usePlaylists((s) => s.playlists);
  const canaisPorLista = usePlaylists((s) => s.canaisPorLista);
  return useMemo(() => selecionarCanais({ playlists, canaisPorLista }), [playlists, canaisPorLista]);
}

/** Categorias ordenadas pela quantidade de canais. */
export function useCategorias(canais: Channel[]): { nome: string; total: number }[] {
  return useMemo(() => {
    const contagem = new Map<string, number>();
    for (const c of canais) for (const cat of c.categorias) contagem.set(cat, (contagem.get(cat) ?? 0) + 1);
    return [...contagem]
      .map(([nome, total]) => ({ nome, total }))
      .sort((a, b) => (a.nome === 'Outros' ? 1 : b.nome === 'Outros' ? -1 : b.total - a.total));
  }, [canais]);
}

export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
