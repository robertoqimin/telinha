import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { baixarTexto, canaisDoTexto, ErroLista } from '../sources/baixarLista';
import { LISTA_PADRAO } from '../sources/listasPadrao';
import { Channel, Playlist } from '../types';

// Uma chave por lista, para não carregar tudo de uma vez.
const CHAVE_PLAYLISTS = 'playlists:v1';
const chaveCanais = (id: string) => `canais:v1:${id}`;

type Estado = {
  playlists: Playlist[];
  /** Canais por playlist. */
  canaisPorLista: Record<string, Channel[]>;
  iniciado: boolean;
  carregando: boolean;
  erro?: string;
  /** Aviso não bloqueante, ex.: sem internet mas com cache. */
  aviso?: string;
  /** Ordem de canais usada para trocar de canal no player. */
  fila: string[];

  iniciar: () => Promise<void>;
  atualizarLista: (id: string) => Promise<void>;
  atualizarTodas: () => Promise<void>;
  definirFila: (ids: string[]) => void;
};

async function salvarPlaylists(playlists: Playlist[]) {
  await AsyncStorage.setItem(CHAVE_PLAYLISTS, JSON.stringify(playlists));
}

export const usePlaylists = create<Estado>((set, get) => ({
  playlists: [],
  canaisPorLista: {},
  iniciado: false,
  carregando: false,
  fila: [],

  iniciar: async () => {
    if (get().iniciado || get().carregando) return;
    set({ carregando: true, erro: undefined });
    try {
      const salvo = await AsyncStorage.getItem(CHAVE_PLAYLISTS);
      const playlists: Playlist[] = salvo ? JSON.parse(salvo) : [LISTA_PADRAO];
      const ativas = playlists.filter((p) => p.ativa);
      const pares = await AsyncStorage.multiGet(ativas.map((p) => chaveCanais(p.id)));
      const canaisPorLista: Record<string, Channel[]> = {};
      for (const [chave, valor] of pares) {
        if (valor) canaisPorLista[chave.replace('canais:v1:', '')] = JSON.parse(valor);
      }
      set({ playlists, canaisPorLista, iniciado: true, carregando: false });
      if (!salvo) await salvarPlaylists(playlists);

      // Primeira abertura (ou cache vazio): baixa as listas que ainda não têm canais.
      const semCache = ativas.filter((p) => !canaisPorLista[p.id]?.length);
      if (semCache.length) {
        set({ carregando: true });
        await Promise.all(semCache.map((p) => get().atualizarLista(p.id)));
        set({ carregando: false });
      }
    } catch {
      set({ carregando: false, iniciado: true, erro: 'Não consegui abrir os canais salvos.' });
    }
  },

  atualizarLista: async (id) => {
    const playlist = get().playlists.find((p) => p.id === id);
    if (!playlist?.url) return;
    try {
      const texto = await baixarTexto(playlist.url);
      const { canais, epgUrl } = canaisDoTexto(texto, playlist);
      await AsyncStorage.setItem(chaveCanais(id), JSON.stringify(canais));
      const playlists = get().playlists.map((p) =>
        p.id === id ? { ...p, totalCanais: canais.length, atualizadaEm: Date.now(), epgUrl: epgUrl ?? p.epgUrl } : p,
      );
      await salvarPlaylists(playlists);
      set((s) => ({
        playlists,
        canaisPorLista: { ...s.canaisPorLista, [id]: canais },
        erro: undefined,
        aviso: undefined,
      }));
    } catch (e) {
      const msg = e instanceof ErroLista ? e.message : 'Não consegui atualizar a lista.';
      // Com cache, os canais continuam visíveis e só mostramos um aviso.
      if (get().canaisPorLista[id]?.length) set({ aviso: 'Sem conexão. Mostrando os canais salvos.' });
      else set({ erro: msg });
    }
  },

  atualizarTodas: async () => {
    set({ carregando: true });
    const ativas = get().playlists.filter((p) => p.ativa);
    await Promise.all(ativas.map((p) => get().atualizarLista(p.id)));
    set({ carregando: false });
  },

  definirFila: (ids) => set({ fila: ids }),
}));

/** Todos os canais das listas ativas, em ordem alfabética. */
export function selecionarCanais(s: Pick<Estado, 'playlists' | 'canaisPorLista'>): Channel[] {
  const ativas = s.playlists.filter((p) => p.ativa);
  return ativas
    .flatMap((p) => s.canaisPorLista[p.id] ?? [])
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function buscarCanalPorId(id: string): Channel | undefined {
  const { canaisPorLista } = usePlaylists.getState();
  for (const lista of Object.values(canaisPorLista)) {
    const c = lista.find((x) => x.id === id);
    if (c) return c;
  }
  return undefined;
}
