import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { baixarTexto, canaisDoTexto, ErroLista } from '@telinha/core/sources/baixarLista';
import listaInicialJson from '@telinha/core/sources/listaInicial.json';
import { LISTA_PADRAO } from '@telinha/core/sources/listasPadrao';
import { hashTexto, traduzirCategoria } from '@telinha/core/sources/m3u';
import { Channel, Playlist, TipoPlaylist } from '@telinha/core/types';
import { apagarCanais, gravarCanais, lerCanais as lerArquivoCanais } from './arquivoCanais';
import { useStatus } from './status';

// Listas no AsyncStorage (pequeno); os canais de cada lista ficam em arquivos (ver arquivoCanais.ts).
const CHAVE_PLAYLISTS = 'playlists:v1';
export const ID_AVULSOS = 'avulsos';

/** Cópia da lista padrão embutida no app (gerada por scripts/lista-inicial.ts). */
type ListaInicial = {
  geradaEm: number;
  epgUrl?: string;
  canais: Channel[];
  status: Record<string, 'no-ar' | 'fora-do-ar'>;
};
const LISTA_INICIAL = listaInicialJson as unknown as ListaInicial;

export type NovaPlaylist = {
  nome: string;
  tipo: Exclude<TipoPlaylist, 'avulso' | 'padrao'>;
  url?: string;
  /** Texto M3U já baixado ou lido do arquivo (vem da prévia). */
  texto: string;
};

export type CanalAvulso = { nome: string; url: string; grupo?: string };

type Estado = {
  playlists: Playlist[];
  /** Canais por playlist (só das listas carregadas). */
  canaisPorLista: Record<string, Channel[]>;
  iniciado: boolean;
  carregando: boolean;
  /** Ids das listas sendo atualizadas agora. */
  atualizando: string[];
  erro?: string;
  /** Aviso não bloqueante, ex.: sem internet mas com cache. */
  aviso?: string;
  /** Ordem de canais usada para trocar de canal no player. */
  fila: string[];

  iniciar: () => Promise<void>;
  atualizarLista: (id: string) => Promise<void>;
  atualizarTodas: () => Promise<void>;
  adicionarPlaylist: (nova: NovaPlaylist) => Promise<Playlist>;
  adicionarCanalAvulso: (canal: CanalAvulso) => Promise<void>;
  renomear: (id: string, nome: string) => Promise<void>;
  alternarAtiva: (id: string) => Promise<void>;
  excluir: (id: string) => Promise<void>;
  restaurarPadrao: () => Promise<void>;
  definirFila: (ids: string[]) => void;
};

async function salvarPlaylists(playlists: Playlist[]) {
  await AsyncStorage.setItem(CHAVE_PLAYLISTS, JSON.stringify(playlists));
}

async function lerCanais(id: string): Promise<Channel[]> {
  return (await lerArquivoCanais(id)) ?? [];
}

function novoId() {
  return `lista-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const usePlaylists = create<Estado>((set, get) => {
  /** Grava a lista de playlists e os canais de uma delas, e atualiza o estado. */
  async function gravar(playlists: Playlist[], id?: string, canais?: Channel[]) {
    if (id && canais) await gravarCanais(id, canais);
    await salvarPlaylists(playlists);
    set((s) => ({
      playlists,
      canaisPorLista: id && canais ? { ...s.canaisPorLista, [id]: canais } : s.canaisPorLista,
    }));
  }

  return {
    playlists: [],
    canaisPorLista: {},
    iniciado: false,
    carregando: false,
    atualizando: [],
    fila: [],

    iniciar: async () => {
      if (get().iniciado || get().carregando) return;
      set({ carregando: true, erro: undefined });
      try {
        const [, salvo] = await Promise.all([useStatus.getState().carregar(), AsyncStorage.getItem(CHAVE_PLAYLISTS)]);
        let playlists: Playlist[] = salvo ? JSON.parse(salvo) : [LISTA_PADRAO];
        const ativas = playlists.filter((p) => p.ativa);
        // Cada lista é lida à parte: uma lista com o arquivo estragado não esconde as outras
        // (ela fica sem canais e é baixada de novo logo abaixo).
        const lidas = await Promise.all(ativas.map(async (p) => [p.id, await lerArquivoCanais(p.id)] as const));
        const canaisPorLista: Record<string, Channel[]> = {};
        for (const [id, canais] of lidas) if (canais?.length) canaisPorLista[id] = canais;

        // Primeira abertura: a lista padrão aparece na hora com a cópia embutida no app,
        // com os canais que estavam fora do ar já escondidos. A versão atual é baixada logo depois.
        const padrao = ativas.find((p) => p.id === LISTA_PADRAO.id);
        const usouCopia = !!padrao && !canaisPorLista[padrao.id]?.length && LISTA_INICIAL.canais.length > 0;
        if (padrao && usouCopia) {
          canaisPorLista[padrao.id] = LISTA_INICIAL.canais;
          playlists = playlists.map((p) =>
            p.id === padrao.id
              ? { ...p, totalCanais: LISTA_INICIAL.canais.length, epgUrl: p.epgUrl ?? LISTA_INICIAL.epgUrl }
              : p,
          );
          useStatus.getState().semear(LISTA_INICIAL.status, LISTA_INICIAL.geradaEm);
        }

        set({ playlists, canaisPorLista, iniciado: true, carregando: false });
        if (!salvo) await salvarPlaylists(playlists);
        // Em segundo plano, sem esqueleto: troca a cópia pela lista atual (os ids não mudam).
        if (padrao && usouCopia) get().atualizarLista(padrao.id);

        // Primeira abertura (ou cache vazio): baixa as listas com URL que ainda não têm canais.
        const semCache = ativas.filter((p) => p.url && !canaisPorLista[p.id]?.length);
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
      set((s) => ({ atualizando: [...s.atualizando, id] }));
      try {
        const texto = await baixarTexto(playlist.url);
        const { canais, epgUrl } = canaisDoTexto(texto, playlist);
        const playlists = get().playlists.map((p) =>
          p.id === id
            ? { ...p, totalCanais: canais.length, atualizadaEm: Date.now(), epgUrl: epgUrl ?? p.epgUrl }
            : p,
        );
        await gravar(playlists, id, canais);
        set({ erro: undefined, aviso: undefined });
      } catch (e) {
        const msg = e instanceof ErroLista ? e.message : 'Não consegui atualizar a lista.';
        // Com cache, os canais continuam visíveis e só mostramos um aviso.
        if (get().canaisPorLista[id]?.length) set({ aviso: 'Sem conexão. Mostrando os canais salvos.' });
        else set({ erro: msg });
      } finally {
        set((s) => ({ atualizando: s.atualizando.filter((x) => x !== id) }));
      }
    },

    atualizarTodas: async () => {
      set({ carregando: true });
      const ativas = get().playlists.filter((p) => p.ativa && p.url);
      await Promise.all(ativas.map((p) => get().atualizarLista(p.id)));
      set({ carregando: false });
    },

    adicionarPlaylist: async ({ nome, tipo, url, texto }) => {
      const playlist: Playlist = {
        id: novoId(),
        nome: nome.trim() || 'Minha lista',
        url,
        tipo,
        ativa: true,
        totalCanais: 0,
        atualizadaEm: Date.now(),
      };
      const { canais, epgUrl } = canaisDoTexto(texto, playlist);
      const final = { ...playlist, totalCanais: canais.length, epgUrl };
      await gravar([...get().playlists, final], final.id, canais);
      return final;
    },

    adicionarCanalAvulso: async ({ nome, url, grupo }) => {
      let playlists = get().playlists;
      if (!playlists.some((p) => p.id === ID_AVULSOS)) {
        playlists = [
          ...playlists,
          { id: ID_AVULSOS, nome: 'Canais avulsos', tipo: 'avulso', ativa: true, totalCanais: 0 },
        ];
      }
      const atuais = get().canaisPorLista[ID_AVULSOS] ?? (await lerCanais(ID_AVULSOS));
      const categoria = grupo?.trim() ? traduzirCategoria(grupo) : 'Avulsos';
      const canal: Channel = {
        id: `${ID_AVULSOS}:${hashTexto(url.trim())}`,
        nome: nome.trim() || 'Canal avulso',
        url: url.trim(),
        grupo: categoria,
        categorias: [categoria],
        playlistId: ID_AVULSOS,
        status: 'desconhecido',
      };
      const canais = [...atuais.filter((c) => c.id !== canal.id), canal];
      playlists = playlists.map((p) =>
        p.id === ID_AVULSOS ? { ...p, ativa: true, totalCanais: canais.length, atualizadaEm: Date.now() } : p,
      );
      await gravar(playlists, ID_AVULSOS, canais);
    },

    renomear: async (id, nome) => {
      const limpo = nome.trim();
      if (!limpo) return;
      await gravar(get().playlists.map((p) => (p.id === id ? { ...p, nome: limpo } : p)));
    },

    alternarAtiva: async (id) => {
      const playlists = get().playlists.map((p) => (p.id === id ? { ...p, ativa: !p.ativa } : p));
      const agoraAtiva = playlists.find((p) => p.id === id)?.ativa;
      // Ao reativar, carrega os canais salvos se ainda não estiverem em memória.
      if (agoraAtiva && !get().canaisPorLista[id]) {
        await gravar(playlists, id, await lerCanais(id));
      } else {
        await gravar(playlists);
      }
    },

    excluir: async (id) => {
      const ids = (get().canaisPorLista[id] ?? (await lerCanais(id))).map((c) => c.id);
      await apagarCanais(id);
      const playlists = get().playlists.filter((p) => p.id !== id);
      await salvarPlaylists(playlists);
      set((s) => {
        const canaisPorLista = { ...s.canaisPorLista };
        delete canaisPorLista[id];
        return { playlists, canaisPorLista };
      });
      useStatus.getState().esquecer(ids);
    },

    restaurarPadrao: async () => {
      if (get().playlists.some((p) => p.id === LISTA_PADRAO.id)) return;
      await gravar([LISTA_PADRAO, ...get().playlists]);
      await get().atualizarLista(LISTA_PADRAO.id);
    },

    definirFila: (ids) => set({ fila: ids }),
  };
});

// localeCompare com idioma cria um comparador a cada chamada, o que é lento no Hermes.
const ordemAlfabetica = new Intl.Collator('pt-BR', { sensitivity: 'base' });
let canaisCache: { playlists: Playlist[]; canaisPorLista: Record<string, Channel[]>; valor: Channel[] } | undefined;

/** Todos os canais das listas ativas, em ordem alfabética. Calculado uma vez para o app todo. */
export function selecionarCanais(s: Pick<Estado, 'playlists' | 'canaisPorLista'>): Channel[] {
  if (canaisCache?.playlists === s.playlists && canaisCache.canaisPorLista === s.canaisPorLista) return canaisCache.valor;
  const ativas = s.playlists.filter((p) => p.ativa);
  const valor = ativas
    .flatMap((p) => s.canaisPorLista[p.id] ?? [])
    .sort((a, b) => ordemAlfabetica.compare(a.nome, b.nome));
  canaisCache = { playlists: s.playlists, canaisPorLista: s.canaisPorLista, valor };
  return valor;
}
