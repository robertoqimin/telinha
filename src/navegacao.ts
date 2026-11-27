import { router } from 'expo-router';
import { usePlaylists } from './store/playlists';
import { Channel, Midia } from './types';

/** Abre o player e guarda a lista visível para trocar de canal deslizando. */
export function abrirCanal(canal: Channel, lista: Channel[]) {
  usePlaylists.getState().definirFila(lista.map((c) => c.id));
  router.push({ pathname: '/player/[id]', params: { id: canal.id } });
}

/** Abre um vídeo ou áudio da biblioteca (retoma de onde parou). */
export function abrirMidia(midia: Midia) {
  router.push({ pathname: '/midia/[id]', params: { id: midia.id } });
}
