import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { emLotes, temInternet, verificarStream } from '@telinha/core/sources/healthcheck';
import { Channel, StatusCanal } from '@telinha/core/types';

const CHAVE = 'status:v1';
const CHAVE_MOSTRAR = 'status:mostrarForaDoAr:v1';
const CONCORRENCIA = 12;
/** Depois desse tempo, o canal é verificado de novo. */
const VALIDADE_MS = 6 * 60 * 60 * 1000;
const SALVAR_A_CADA = 25;
/** Os resultados da verificação são aplicados em blocos, para não redesenhar as listas a cada canal. */
const APLICAR_A_CADA_MS = 1500;
/** Depois de tantas falhas seguidas, confere se o problema é a internet do celular. */
const FALHAS_PARA_CONFERIR = 12;

type Registro = { s: Exclude<StatusCanal, 'desconhecido'>; t: number };

type Estado = {
  registros: Record<string, Registro>;
  carregado: boolean;
  verificando: boolean;
  /** A última verificação parou porque o celular estava sem internet. */
  semInternet: boolean;
  feitos: number;
  total: number;
  /** Mostrar também os canais fora do ar na aba Canais. */
  mostrarForaDoAr: boolean;

  carregar: () => Promise<void>;
  verificar: (canais: Channel[], opcoes?: { forcar?: boolean }) => Promise<void>;
  marcar: (id: string, status: Registro['s']) => void;
  /** Status de partida (da cópia embutida da lista), só para canais ainda sem registro. */
  semear: (status: Record<string, Registro['s']>, t: number) => void;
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
  semInternet: false,
  feitos: 0,
  total: 0,
  mostrarForaDoAr: false,

  carregar: async () => {
    if (get().carregado) return;
    try {
      const [salvo, mostrar] = await Promise.all([AsyncStorage.getItem(CHAVE), AsyncStorage.getItem(CHAVE_MOSTRAR)]);
      set({ registros: salvo ? JSON.parse(salvo) : {}, mostrarForaDoAr: mostrar === 'true', carregado: true });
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

    // Sem internet, nada é marcado (senão todos os canais sumiriam como "fora do ar").
    if (!(await temInternet())) {
      if (!cancelado()) set({ verificando: false, semInternet: true });
      return;
    }
    set({ semInternet: false });

    let desdeUltimoSalvar = 0;
    // Falhas só são gravadas depois de confirmar que a internet está funcionando.
    let falhasPendentes: string[] = [];
    let semRede = false;
    let novos: Record<string, Registro> = {};
    let qtdNovos = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const aplicar = () => {
      clearTimeout(timer);
      timer = undefined;
      if (!qtdNovos || cancelado()) return;
      const lote = novos;
      const qtd = qtdNovos;
      novos = {};
      qtdNovos = 0;
      set((s) => ({ registros: { ...s.registros, ...lote }, feitos: s.feitos + qtd }));
      desdeUltimoSalvar += qtd;
      if (desdeUltimoSalvar >= SALVAR_A_CADA) {
        desdeUltimoSalvar = 0;
        salvar(get().registros);
      }
    };

    const registrar = (ids: string[], status: Registro['s']) => {
      if (!ids.length) return;
      const t = Date.now();
      for (const id of ids) novos[id] = { s: status, t };
      qtdNovos += ids.length;
      if (!timer) timer = setTimeout(aplicar, APLICAR_A_CADA_MS);
    };

    const confirmarFalhas = async () => {
      const lote = falhasPendentes;
      falhasPendentes = [];
      if (await temInternet()) registrar(lote, 'fora-do-ar');
      else semRede = true;
    };

    await emLotes(
      pendentes,
      CONCORRENCIA,
      async (canal) => {
        const ok = await verificarStream(canal);
        if (cancelado() || semRede) return;
        if (ok) {
          // Um canal respondeu: a internet está ok, as falhas anteriores valem.
          registrar(falhasPendentes, 'fora-do-ar');
          falhasPendentes = [];
          registrar([canal.id], 'no-ar');
        } else {
          falhasPendentes.push(canal.id);
          if (falhasPendentes.length >= FALHAS_PARA_CONFERIR) await confirmarFalhas();
        }
      },
      () => cancelado() || semRede,
    );
    if (!cancelado() && !semRede && falhasPendentes.length) await confirmarFalhas();
    aplicar();

    if (!cancelado()) {
      set({ verificando: false, semInternet: semRede });
      await salvar(get().registros);
    }
  },

  // O player também informa o status quando um canal toca ou falha.
  marcar: (id, status) => {
    set((s) => ({ registros: { ...s.registros, [id]: { s: status, t: Date.now() } } }));
    salvar(get().registros);
  },

  semear: (status, t) => {
    set((s) => {
      const registros = { ...s.registros };
      for (const [id, st] of Object.entries(status)) if (!registros[id]) registros[id] = { s: st, t };
      return { registros };
    });
  },

  esquecer: (ids) => {
    const registros = { ...get().registros };
    for (const id of ids) delete registros[id];
    set({ registros });
    salvar(registros);
  },

  alternarMostrarForaDoAr: () => {
    const mostrarForaDoAr = !get().mostrarForaDoAr;
    set({ mostrarForaDoAr });
    // Fica salvo, como as outras opções de Ajustes.
    AsyncStorage.setItem(CHAVE_MOSTRAR, String(mostrarForaDoAr)).catch(() => {});
  },
}));

export function statusDe(registros: Record<string, Registro>, id: string): StatusCanal {
  return registros[id]?.s ?? 'desconhecido';
}
