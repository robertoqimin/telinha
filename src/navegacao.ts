import { router } from 'expo-router';
import { usePlaylists } from './store/playlists';
import { Channel, Midia } from './types';

// Dois toques rápidos abririam dois players empilhados, com o de baixo tocando escondido.
let ultimaAbertura = 0;
function podeAbrir() {
  const agora = Date.now();
  if (agora - ultimaAbertura < 1000) return false;
  ultimaAbertura = agora;
  return true;
}

/** Abre o player e guarda a lista visível para trocar de canal deslizando. */
export function abrirCanal(canal: Channel, lista: Channel[]) {
  if (!podeAbrir()) return;
  usePlaylists.getState().definirFila(lista.map((c) => c.id));
  router.push({ pathname: '/player/[id]', params: { id: canal.id } });
}

/** Abre um vídeo ou áudio da biblioteca (retoma de onde parou). */
export function abrirMidia(midia: Midia) {
  if (!podeAbrir()) return;
  router.push({ pathname: '/midia/[id]', params: { id: midia.id } });
}
