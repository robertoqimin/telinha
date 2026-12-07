import { Channel, Playlist } from '../types';
import { hashTexto, parseM3U, pareceM3U } from './m3u';

export class ErroLista extends Error {}

const TIMEOUT_MS = 20_000;

export async function baixarTexto(url: string): Promise<string> {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), TIMEOUT_MS);
  try {
    const resp = await fetch(url, { signal: controle.signal });
    if (!resp.ok) throw new ErroLista('Não consegui baixar a lista. Confira o link.');
    return await resp.text();
  } catch (e) {
    if (e instanceof ErroLista) throw e;
    throw new ErroLista('Não consegui baixar a lista. Confira o link e a sua internet.');
  } finally {
    clearTimeout(timer);
  }
}

/** Transforma o texto M3U em canais desta playlist, sem ids repetidos. */
export function canaisDoTexto(texto: string, playlist: Playlist) {
  if (!pareceM3U(texto)) throw new ErroLista('Esse link não parece uma lista IPTV.');
  const { canais, epgUrl } = parseM3U(texto, { somenteHls: playlist.somenteHls });
  const vistos = new Set<string>();
  const resultado: Channel[] = [];
  for (const c of canais) {
    const id = `${playlist.id}:${hashTexto(c.url)}`;
    if (vistos.has(id)) continue;
    vistos.add(id);
    resultado.push({ ...c, id, playlistId: playlist.id, status: 'desconhecido' });
  }
  return { canais: resultado, epgUrl };
}
