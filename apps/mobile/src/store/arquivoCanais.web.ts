// Versão web (e desktop) de arquivoCanais.ts: os canais de cada lista ficam no IndexedDB.
// O localStorage tem limite de ~5 MB, pouco para listas grandes; o IndexedDB aguenta centenas de MB.
// Mesma interface da versão do celular, para playlists.ts e backup.ts não precisarem saber a diferença.
import { type Channel } from '@telinha/core/types';

const BANCO = 'telinha';
const TABELA = 'canais';

let conexao: Promise<IDBDatabase> | null = null;

function abrir() {
  conexao ??= new Promise<IDBDatabase>((resolver, rejeitar) => {
    const pedido = indexedDB.open(BANCO, 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(TABELA);
    pedido.onsuccess = () => resolver(pedido.result);
    pedido.onerror = () => {
      conexao = null;
      rejeitar(pedido.error);
    };
  });
  return conexao;
}

async function operar<T>(modo: IDBTransactionMode, fazer: (tabela: IDBObjectStore) => IDBRequest<T>) {
  const banco = await abrir();
  return new Promise<T>((resolver, rejeitar) => {
    const pedido = fazer(banco.transaction(TABELA, modo).objectStore(TABELA));
    pedido.onsuccess = () => resolver(pedido.result);
    pedido.onerror = () => rejeitar(pedido.error);
  });
}

/** Lê os canais de uma lista. Sem dados ou com erro devolve null (a lista é baixada de novo). */
export async function lerCanais(id: string): Promise<Channel[] | null> {
  try {
    const texto = await operar<string | undefined>('readonly', (t) => t.get(id));
    return texto ? (JSON.parse(texto) as Channel[]) : null;
  } catch {
    return null;
  }
}

export async function gravarCanais(id: string, canais: Channel[]) {
  await operar('readwrite', (t) => t.put(JSON.stringify(canais), id));
}

export async function apagarCanais(id: string) {
  try {
    await operar('readwrite', (t) => t.delete(id));
  } catch {}
}
