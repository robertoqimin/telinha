import { ungzip } from 'pako';
import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import {
  agoraEProximo,
  idEpgPara,
  idsDeCanaisXmltv,
  indexarCanaisEpg,
  parseXmltv,
  Programa,
} from '@telinha/core/sources/xmltv';
import { Channel } from '@telinha/core/types';
import { gravar, ler } from './persistido';

// Guia gratuito com os principais canais nacionais (cerca de 120 KB compactado).
// O iptv-org não publica guias prontos; ver o roadmap, Fase 2.
export const FONTE_EPG = 'https://epgshare01.online/epgshare01/epg_ripper_BR2.xml.gz';

const CHAVE = 'epg:v1';
const VALIDADE_MS = 6 * 60 * 60 * 1000;
const HORAS_GUARDADAS = 24;
const TIMEOUT_MS = 30_000;

type Cache = { programas: Record<string, Programa[]>; disponiveis: string[]; atualizadoEm: number };

type Estado = Cache & {
  carregado: boolean;
  carregando: boolean;
  erro?: string;
  /** Muda a cada minuto, para o "agora passando" se atualizar sozinho. */
  minuto: number;
  /** Desliga o EPG (ex.: se ficar pesado ou lento). */
  ativo: boolean;

  carregar: () => Promise<void>;
  atualizar: (opcoes?: { forcar?: boolean }) => Promise<void>;
  tique: () => void;
  alternarAtivo: () => void;
};

export const useEpg = create<Estado>((set, get) => ({
  programas: {},
  disponiveis: [],
  atualizadoEm: 0,
  carregado: false,
  carregando: false,
  minuto: Math.floor(Date.now() / 60_000),
  ativo: true,

  carregar: async () => {
    const cache = await ler<Cache | null>(CHAVE, null);
    const ativo = await ler<boolean>(`${CHAVE}:ativo`, true);
    set({ ...(cache ?? {}), ativo, carregado: true });
  },

  atualizar: async ({ forcar } = {}) => {
    const { carregando, atualizadoEm, ativo } = get();
    if (!ativo || carregando || (!forcar && Date.now() - atualizadoEm < VALIDADE_MS)) return;
    set({ carregando: true, erro: undefined });
    const controle = new AbortController();
    const timer = setTimeout(() => controle.abort(), TIMEOUT_MS);
    try {
      const resp = await fetch(FONTE_EPG, { signal: controle.signal });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const bytes = new Uint8Array(await resp.arrayBuffer());
      // O guia vem em .gz (assinatura 1f 8b); o pako descompacta e decodifica o UTF-8.
      if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) throw new Error('Guia não está em gzip');
      const xml = ungzip(bytes, { to: 'string' });
      const disponiveis = [...idsDeCanaisXmltv(xml)];
      const { programas } = parseXmltv(xml, { horas: HORAS_GUARDADAS });
      const cache: Cache = { programas, disponiveis, atualizadoEm: Date.now() };
      set({ ...cache, carregando: false });
      gravar(CHAVE, cache);
    } catch {
      set({ carregando: false, erro: 'Não consegui baixar a programação.' });
    } finally {
      clearTimeout(timer);
    }
  },

  tique: () => set({ minuto: Math.floor(Date.now() / 60_000) }),

  alternarAtivo: () => {
    const ativo = !get().ativo;
    set({ ativo });
    gravar(`${CHAVE}:ativo`, ativo);
  },
}));

/** Mantém o relógio do EPG e baixa o guia quando estiver velho. Usar uma vez, no layout raiz. */
export function useEpgAutomatico(pronto: boolean) {
  const carregado = useEpg((s) => s.carregado);
  useEffect(() => {
    useEpg.getState().carregar();
    const intervalo = setInterval(() => useEpg.getState().tique(), 60_000);
    return () => clearInterval(intervalo);
  }, []);
  useEffect(() => {
    // Espera os canais aparecerem antes de baixar o guia, para não disputar a rede.
    if (carregado && pronto) {
      const t = setTimeout(() => useEpg.getState().atualizar(), 3000);
      return () => clearTimeout(t);
    }
  }, [carregado, pronto]);
}

type IndiceEpg = { indice: Map<string, string>; conjunto: Set<string> };
let indiceCache: { de: string[]; valor: IndiceEpg } | undefined;

/**
 * Índice nome-normalizado → id do guia, compartilhado pelo app todo e recalculado só quando o guia muda
 * (com useMemo, cada linha da lista montava o próprio índice).
 */
function indiceDo(disponiveis: string[]): IndiceEpg {
  if (indiceCache?.de !== disponiveis) {
    const conjunto = new Set(disponiveis);
    indiceCache = { de: disponiveis, valor: { indice: indexarCanaisEpg(conjunto), conjunto } };
  }
  return indiceCache.valor;
}

function useIndiceEpg() {
  return indiceDo(useEpg((s) => s.disponiveis));
}

/** Programa atual e próximo de um canal (vazio se não houver guia para ele). */
export function useAgoraPassando(canal: Pick<Channel, 'epgId'> | undefined) {
  const { indice, conjunto } = useIndiceEpg();
  const programas = useEpg((s) => s.programas);
  const minuto = useEpg((s) => s.minuto);
  const ativo = useEpg((s) => s.ativo);
  return useMemo(() => {
    if (!ativo || !canal) return {};
    const id = idEpgPara(canal.epgId, indice, conjunto);
    return id ? agoraEProximo(programas[id], minuto * 60_000) : {};
  }, [ativo, canal, indice, conjunto, programas, minuto]);
}

/** Programação do canal a partir do programa atual (o guia guarda as próximas 24 horas). */
export function useProgramacao(canal: Pick<Channel, 'epgId'> | undefined): Programa[] {
  const { indice, conjunto } = useIndiceEpg();
  const programas = useEpg((s) => s.programas);
  const minuto = useEpg((s) => s.minuto);
  const ativo = useEpg((s) => s.ativo);
  return useMemo(() => {
    if (!ativo || !canal) return [];
    const id = idEpgPara(canal.epgId, indice, conjunto);
    const agora = minuto * 60_000;
    return id ? (programas[id] ?? []).filter((p) => p.fim > agora) : [];
  }, [ativo, canal, indice, conjunto, programas, minuto]);
}
