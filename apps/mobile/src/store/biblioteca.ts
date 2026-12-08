import { Platform } from 'react-native';
import { create } from 'zustand';
import { Midia } from '@telinha/core/types';
import { useHistorico } from './historico';
import * as armazem from './armazemBiblioteca';
import { gravar, ler } from './persistido';
import { APARELHO } from '../textos';

export { uriDoArquivo } from './armazemBiblioteca';

const CHAVE = 'biblioteca:v1';

const VIDEO = ['mp4', 'm4v', 'mov', 'mkv', 'webm', '3gp'];
const AUDIO = ['mp3', 'm4a', 'aac', 'wav', 'ogg', 'opus', 'flac'];
/** O iPhone não toca MKV, WebM nem OGG nativamente. */
const NAO_TOCA_NO_IPHONE = ['mkv', 'webm', 'ogg', 'opus'];

export const MENSAGEM_FORMATO = `Esse formato não é suportado neste ${APARELHO}.`;

export function formatoSuportado(extensao: string) {
  return !(Platform.OS === 'ios' && NAO_TOCA_NO_IPHONE.includes(extensao));
}

function extensaoDe(nome: string) {
  return nome.split('.').pop()?.toLowerCase() ?? '';
}

function semExtensao(nome: string) {
  return nome.replace(/\.[^.]+$/, '').replace(/[._]+/g, ' ').trim() || nome;
}

export type ResultadoImportacao = { adicionadas: number; recusadas: string[] };

type Estado = {
  midias: Midia[];
  carregado: boolean;
  /** Quantos arquivos ainda estão sendo copiados. */
  importando: number;
  carregar: () => Promise<void>;
  importar: () => Promise<ResultadoImportacao | null>;
  renomear: (id: string, nome: string) => void;
  excluir: (id: string) => void;
  limpar: () => void;
  salvarPosicao: (id: string, posicao: number, duracao?: number) => void;
  /** Copia a legenda para a pasta da biblioteca e liga ao vídeo. */
  definirLegenda: (id: string, uri: string, nome: string) => Promise<void>;
};

function salvar(midias: Midia[]) {
  gravar(CHAVE, midias);
}

export const useBiblioteca = create<Estado>((set, get) => ({
  midias: [],
  carregado: false,
  importando: 0,

  carregar: async () => {
    const salvas = await ler<Midia[]>(CHAVE, []);
    // Some com o que foi apagado por fora do app (ex.: limpeza do sistema).
    const existe = await Promise.all(salvas.map((m) => armazem.existe(m.arquivo)));
    const existentes = salvas.filter((_, i) => existe[i]);
    set({ midias: existentes, carregado: true });
    if (existentes.length !== salvas.length) salvar(existentes);
  },

  importar: async () => {
    const escolhidos = await armazem.escolherArquivos();
    if (!escolhidos) return null;

    const recusadas: string[] = [];
    const aceitas = escolhidos.filter((a) => {
      const ext = extensaoDe(a.nome);
      const conhecido = VIDEO.includes(ext) || AUDIO.includes(ext);
      if (!conhecido || !formatoSuportado(ext)) {
        recusadas.push(a.nome);
        armazem.descartar(a);
        return false;
      }
      return true;
    });

    set((s) => ({ importando: s.importando + aceitas.length }));
    let adicionadas = 0;

    for (const asset of aceitas) {
      try {
        const extensao = extensaoDe(asset.nome);
        const id = `midia-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        const { arquivo, tamanho } = await armazem.guardar(asset, id, extensao);
        const uri = armazem.uriDoArquivo(arquivo);

        const tipo: Midia['tipo'] =
          AUDIO.includes(extensao) || asset.mimeType?.startsWith('audio/') ? 'audio' : 'video';
        const duracao = await armazem.lerDuracao(uri);
        const miniatura = tipo === 'video' ? await armazem.gerarMiniatura(uri, id, duracao) : undefined;

        const midia: Midia = {
          id,
          nome: semExtensao(asset.nome),
          tipo,
          arquivo,
          miniatura,
          extensao,
          tamanho,
          duracao,
          posicao: 0,
          adicionadaEm: Date.now(),
        };
        const midias = [midia, ...get().midias];
        set({ midias });
        salvar(midias);
        adicionadas += 1;
      } catch {
        recusadas.push(asset.nome);
      } finally {
        set((s) => ({ importando: s.importando - 1 }));
      }
    }
    return { adicionadas, recusadas };
  },

  renomear: (id, nome) => {
    const midias = get().midias.map((m) => (m.id === id ? { ...m, nome: nome.trim() || m.nome } : m));
    set({ midias });
    salvar(midias);
  },

  excluir: (id) => {
    const midia = get().midias.find((m) => m.id === id);
    if (!midia) return;
    for (const nome of [midia.arquivo, midia.miniatura, midia.legenda]) if (nome) armazem.apagar(nome);
    const midias = get().midias.filter((m) => m.id !== id);
    set({ midias });
    salvar(midias);
    useHistorico.getState().remover(id);
  },

  limpar: () => {
    armazem.apagarTudo();
    for (const m of get().midias) useHistorico.getState().remover(m.id);
    set({ midias: [] });
    salvar([]);
  },

  definirLegenda: async (id, uri, nome) => {
    const midia = get().midias.find((m) => m.id === id);
    if (!midia) return;
    try {
      const arquivo = `${id}-legenda.${extensaoDe(nome) || 'srt'}`;
      if (midia.legenda && midia.legenda !== arquivo) armazem.apagar(midia.legenda);
      await armazem.guardarLegenda(uri, arquivo);
      const midias = get().midias.map((m) => (m.id === id ? { ...m, legenda: arquivo } : m));
      set({ midias });
      salvar(midias);
    } catch {}
  },

  salvarPosicao: (id, posicao, duracao) => {
    const midias = get().midias.map((m) =>
      m.id === id
        ? {
            ...m,
            // Perto do fim conta como "assistido": a próxima vez começa do zero.
            posicao: (duracao || m.duracao) && posicao > (duracao || m.duracao) - 10 ? 0 : Math.max(0, posicao),
            duracao: duracao && duracao > 0 ? duracao : m.duracao,
            assistidaEm: Date.now(),
          }
        : m,
    );
    set({ midias });
    salvar(midias);
  },
}));

/** Espaço ocupado pela biblioteca, em bytes. */
export function useEspacoBiblioteca() {
  return useBiblioteca((s) => s.midias.reduce((t, m) => t + m.tamanho, 0));
}

export function formatarTamanho(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(bytes < 10 * 1024 ** 2 ? 1 : 0)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}

export function formatarDuracao(segundos: number) {
  const s = Math.max(0, Math.round(segundos));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
