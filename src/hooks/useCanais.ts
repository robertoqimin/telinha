import { useEffect, useMemo } from 'react';
import { selecionarCanais, usePlaylists } from '../store/playlists';
import { useStatus } from '../store/status';
import { Channel } from '../types';

/** Verifica em segundo plano (com o app aberto) os canais ainda sem status recente. */
export function useVerificacaoAutomatica() {
  const canais = useCanais();
  const iniciado = usePlaylists((s) => s.iniciado);
  const carregando = usePlaylists((s) => s.carregando);
  const statusCarregado = useStatus((s) => s.carregado);
  useEffect(() => {
    if (!iniciado || carregando || !statusCarregado || !canais.length) return;
    useStatus.getState().verificar(canais);
  }, [canais, iniciado, carregando, statusCarregado]);
}

/**
 * Canais visíveis na aba Canais: esconde os fora do ar (a não ser que o usuário peça)
 * e aplica o filtro de lista.
 */
export function useCanaisVisiveis(listaId: string | null): Channel[] {
  const canais = useCanais();
  const registros = useStatus((s) => s.registros);
  const mostrarForaDoAr = useStatus((s) => s.mostrarForaDoAr);
  return useMemo(
    () =>
      canais.filter(
        (c) =>
          (!listaId || c.playlistId === listaId) &&
          (mostrarForaDoAr || registros[c.id]?.s !== 'fora-do-ar'),
      ),
    [canais, registros, mostrarForaDoAr, listaId],
  );
}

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
