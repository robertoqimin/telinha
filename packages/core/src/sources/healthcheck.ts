import { Channel } from '../types';
import { ehHls } from './m3u';

const TIMEOUT_MS = 5_000;

/**
 * Testa se o stream responde. Para HLS, confere se o corpo é uma playlist (#EXTM3U).
 * Para outros formatos, basta a resposta HTTP ser OK (o download é cancelado em seguida).
 */
export async function verificarStream(canal: Pick<Channel, 'url' | 'headers'>): Promise<boolean> {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), TIMEOUT_MS);
  try {
    const resp = await fetch(canal.url, { headers: canal.headers, signal: controle.signal });
    if (!resp.ok) return false;
    const tipo = resp.headers.get('content-type') ?? '';
    if (!ehHls(canal.url) && !tipo.includes('mpegurl')) return true;
    const corpo = await resp.text();
    return corpo.trimStart().startsWith('#EXTM3U');
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    controle.abort();
  }
}

/**
 * Confere se o celular está com internet, para não confundir "sem rede" com "canal fora do ar".
 * Usa o mesmo site da lista padrão (GitHub Pages).
 */
export async function temInternet(): Promise<boolean> {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), TIMEOUT_MS);
  try {
    const resp = await fetch('https://iptv-org.github.io/', { method: 'HEAD', signal: controle.signal });
    return resp.status > 0;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** Roda tarefas com no máximo `limite` ao mesmo tempo. */
export async function emLotes<T>(
  itens: T[],
  limite: number,
  tarefa: (item: T) => Promise<void>,
  cancelado: () => boolean,
): Promise<void> {
  let proximo = 0;
  async function trabalhador() {
    while (proximo < itens.length && !cancelado()) {
      const item = itens[proximo++];
      await tarefa(item);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limite, itens.length) }, trabalhador));
}
