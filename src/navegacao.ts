import { router } from 'expo-router';
import { usePlaylists } from './store/playlists';
import { Channel } from './types';

/** Abre o player e guarda a lista visível para trocar de canal deslizando. */
export function abrirCanal(canal: Channel, lista: Channel[]) {
  usePlaylists.getState().definirFila(lista.map((c) => c.id));
  router.push({ pathname: '/player/[id]', params: { id: canal.id } });
}
