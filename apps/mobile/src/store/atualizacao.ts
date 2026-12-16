// Aviso de nova versão: uma vez por dia o app pergunta ao GitHub qual é a última Release.
// Sem internet ou com erro, fica quieto e tenta de novo no dia seguinte.
import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';
import { create } from 'zustand';
import { ehMaisNova, linkParaBaixar, type PlataformaDownload, type Release, ultimaRelease } from '@telinha/core/atualizacao';
import { gravar, ler } from './persistido';

const CHAVE = 'atualizacao:v1';
const UM_DIA_MS = 24 * 60 * 60 * 1000;

/** Versão instalada (a do app.json). */
export const VERSAO_ATUAL = Constants.expoConfig?.version ?? '0.0.0';

type Guardado = {
  ultimaConsulta?: number;
  /** Última Release vista: o aviso aparece mesmo sem internet na próxima abertura. */
  release?: Release;
  /** Versão em que a pessoa tocou "Agora não". */
  ignorada?: string;
};

type Estado = Guardado & {
  procurando: boolean;
  carregar: () => Promise<void>;
  /** Pergunta ao GitHub agora. Devolve a Release nova, nada se está em dia, ou lança se não deu. */
  procurar: () => Promise<Release | undefined>;
  ignorar: () => void;
  baixar: () => void;
};

/** Sistema do aparelho, para escolher o arquivo certo. No desktop vem do Electron. */
function plataforma(): PlataformaDownload {
  if (Platform.OS === 'android' || Platform.OS === 'ios') return Platform.OS;
  const sistema = (globalThis as { telinhaDesktop?: { plataforma?: string } }).telinhaDesktop?.plataforma;
  if (sistema === 'win32') return 'windows';
  if (sistema === 'linux') return 'linux';
  if (sistema === 'darwin') return 'mac';
  return 'web';
}

function salvar(e: Guardado) {
  gravar(CHAVE, { ultimaConsulta: e.ultimaConsulta, release: e.release, ignorada: e.ignorada });
}

export const useAtualizacao = create<Estado>((set, get) => ({
  procurando: false,

  carregar: async () => {
    set(await ler<Guardado>(CHAVE, {}));
    // Em desenvolvimento (e no Expo Go) não procura sozinho: a versão do app.json não é a instalada.
    if (__DEV__) return;
    const { ultimaConsulta } = get();
    if (!ultimaConsulta || Date.now() - ultimaConsulta > UM_DIA_MS) get().procurar().catch(() => {});
  },

  procurar: async () => {
    set({ procurando: true });
    try {
      const release = await ultimaRelease();
      set({ ultimaConsulta: Date.now(), release });
      salvar(get());
      return release && ehMaisNova(release.versao, VERSAO_ATUAL) ? release : undefined;
    } finally {
      set({ procurando: false });
    }
  },

  ignorar: () => {
    const versao = get().release?.versao;
    if (!versao) return;
    set({ ignorada: versao });
    salvar(get());
  },

  baixar: () => {
    const { release } = get();
    if (release) Linking.openURL(linkParaBaixar(release, plataforma())).catch(() => {});
  },
}));

/** A versão nova disponível (mais nova que a instalada), ou nada. */
export function useVersaoNova() {
  return useAtualizacao((s) => (s.release && ehMaisNova(s.release.versao, VERSAO_ATUAL) ? s.release : undefined));
}

/** A versão nova, se a pessoa ainda não tocou "Agora não" nela: é o que mostra a faixa do Início. */
export function useAvisoDeVersao() {
  const nova = useVersaoNova();
  const ignorada = useAtualizacao((s) => s.ignorada);
  return nova && nova.versao !== ignorada ? nova : undefined;
}
