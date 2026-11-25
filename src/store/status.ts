import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { emLotes, verificarStream } from '../sources/healthcheck';
import { Channel, StatusCanal } from '../types';

const CHAVE = 'status:v1';
const CONCORRENCIA = 8;
/** Depois desse tempo, o canal é verificado de novo. */
const VALIDADE_MS = 6 * 60 * 60 * 1000;
const SALVAR_A_CADA = 25;

type Registro = { s: Exclude<StatusCanal, 'desconhecido'>; t: number };

type Estado = {
  registros: Record<string, Registro>;
  carregado: boolean;
  verificando: boolean;
  feitos: number;
  total: number;
  /** Mostrar também os canais fora do ar na aba Canais. */
  mostrarForaDoAr: boolean;

  carregar: () => Promise<void>;
  verificar: (canais: Channel[], opcoes?: { forcar?: boolean }) => Promise<void>;
  marcar: (id: string, status: Registro['s']) => void;
  esquecer: (ids: string[]) => void;
  alternarMostrarForaDoAr: () => void;
};

let execucao = 0;

async function salvar(registros: Record<string, Registro>) {
  await AsyncStorage.setItem(CHAVE, JSON.stringify(registros)).catch(() => {});
}

export const useStatus = create<Estado>((set, get) => ({
  registros: {},
  carregado: false,
  verificando: false,
  feitos: 0,
  total: 0,
  mostrarForaDoAr: false,

  carregar: async () => {
    if (get().carregado) return;
    try {
      const salvo = await AsyncStorage.getItem(CHAVE);
      set({ registros: salvo ? JSON.parse(salvo) : {}, carregado: true });
    } catch {
      set({ carregado: true });
    }
  },

  verificar: async (canais, opcoes = {}) => {
    const agora = Date.now();
    const { registros } = get();
    const pendentes = opcoes.forcar
      ? canais
      : canais.filter((c) => !registros[c.id] || agora - registros[c.id].t > VALIDADE_MS);
    if (!pendentes.length) return;

    // Uma nova verificação cancela a anterior.
    const minha = ++execucao;
    const cancelado = () => minha !== execucao;
    set({ verificando: true, feitos: 0, total: pendentes.length });

    let desdeUltimoSalvar = 0;
    await emLotes(
      pendentes,
      CONCORRENCIA,
      async (canal) => {
        const ok = await verificarStream(canal);
        if (cancelado()) return;
        set((s) => ({
          registros: { ...s.registros, [canal.id]: { s: ok ? 'no-ar' : 'fora-do-ar', t: Date.now() } },
          feitos: s.feitos + 1,
        }));
        if (++desdeUltimoSalvar >= SALVAR_A_CADA) {
          desdeUltimoSalvar = 0;
          salvar(get().registros);
        }
      },
      cancelado,
    );

    if (!cancelado()) {
      set({ verificando: false });
      await salvar(get().registros);
    }
  },

  // O player também informa o status quando um canal toca ou falha.
  marcar: (id, status) => {
    set((s) => ({ registros: { ...s.registros, [id]: { s: status, t: Date.now() } } }));
    salvar(get().registros);
  },

  esquecer: (ids) => {
    const registros = { ...get().registros };
    for (const id of ids) delete registros[id];
    set({ registros });
    salvar(registros);
  },

  alternarMostrarForaDoAr: () => set((s) => ({ mostrarForaDoAr: !s.mostrarForaDoAr })),
}));

export function statusDe(registros: Record<string, Registro>, id: string): StatusCanal {
  return registros[id]?.s ?? 'desconhecido';
}
