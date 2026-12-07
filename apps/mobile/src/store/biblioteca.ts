import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { createVideoPlayer } from 'expo-video';
import * as VideoThumbnails from 'expo-video-thumbnails';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { Midia } from '@telinha/core/types';
import { useHistorico } from './historico';
import { gravar, ler } from './persistido';

const CHAVE = 'biblioteca:v1';

const VIDEO = ['mp4', 'm4v', 'mov', 'mkv', 'webm', '3gp'];
const AUDIO = ['mp3', 'm4a', 'aac', 'wav', 'ogg', 'opus', 'flac'];
/** O iPhone não toca MKV, WebM nem OGG nativamente. */
const NAO_TOCA_NO_IPHONE = ['mkv', 'webm', 'ogg', 'opus'];

export const MENSAGEM_FORMATO = 'Esse formato não é suportado neste celular.';

/** A pasta é recriada a partir do nome do arquivo: no iPhone o caminho do app muda entre instalações. */
function pasta() {
  const dir = new Directory(Paths.document, 'biblioteca');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

export function uriDoArquivo(nome: string) {
  return new File(pasta(), nome).uri;
}

export function formatoSuportado(extensao: string) {
  return !(Platform.OS === 'ios' && NAO_TOCA_NO_IPHONE.includes(extensao));
}

function extensaoDe(nome: string) {
  return nome.split('.').pop()?.toLowerCase() ?? '';
}

function semExtensao(nome: string) {
  return nome.replace(/\.[^.]+$/, '').replace(/[._]+/g, ' ').trim() || nome;
}

/** Abre o arquivo num player invisível só para ler a duração. */
function lerDuracao(uri: string): Promise<number> {
  return new Promise((resolve) => {
    const player = createVideoPlayer({ uri });
    let feito = false;
    const terminar = (duracao: number) => {
      if (feito) return;
      feito = true;
      clearTimeout(limite);
      sub.remove();
      player.release();
      resolve(Number.isFinite(duracao) ? duracao : 0);
    };
    const sub = player.addListener('sourceLoad', ({ duration }) => terminar(duration));
    const limite = setTimeout(() => terminar(player.duration || 0), 6000);
  });
}

async function gerarMiniatura(uri: string, id: string, duracao: number): Promise<string | undefined> {
  try {
    // Um pouco depois do começo, para fugir de telas pretas de abertura.
    const tempo = Math.min(5000, Math.max(0, duracao * 100));
    const { uri: temp } = await VideoThumbnails.getThumbnailAsync(uri, { time: tempo, quality: 0.6 });
    const nome = `${id}.jpg`;
    await new File(temp).move(new File(pasta(), nome));
    return nome;
  } catch {
    return undefined;
  }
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
  definirLegenda: (id: string, uri: string, nome: string) => void;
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
    const existentes = salvas.filter((m) => {
      try {
        return new File(pasta(), m.arquivo).exists;
      } catch {
        return false;
      }
    });
    set({ midias: existentes, carregado: true });
    if (existentes.length !== salvas.length) salvar(existentes);
  },

  importar: async () => {
    const escolha = await DocumentPicker.getDocumentAsync({
      type: ['video/*', 'audio/*', 'video/x-matroska', 'application/octet-stream'],
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (escolha.canceled) return null;

    const recusadas: string[] = [];
    const aceitas = escolha.assets.filter((a) => {
      const ext = extensaoDe(a.name);
      const conhecido = VIDEO.includes(ext) || AUDIO.includes(ext);
      if (!conhecido || !formatoSuportado(ext)) {
        recusadas.push(a.name);
        try {
          new File(a.uri).delete();
        } catch {}
        return false;
      }
      return true;
    });

    set((s) => ({ importando: s.importando + aceitas.length }));
    let adicionadas = 0;

    for (const asset of aceitas) {
      try {
        const extensao = extensaoDe(asset.name);
        const id = `midia-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        const arquivo = `${id}.${extensao}`;
        const destino = new File(pasta(), arquivo);
        // O seletor já copiou para o cache; mover é instantâneo.
        await new File(asset.uri).move(destino);

        const tipo: Midia['tipo'] =
          AUDIO.includes(extensao) || asset.mimeType?.startsWith('audio/') ? 'audio' : 'video';
        const duracao = await lerDuracao(destino.uri);
        const miniatura = tipo === 'video' ? await gerarMiniatura(destino.uri, id, duracao) : undefined;

        const midia: Midia = {
          id,
          nome: semExtensao(asset.name),
          tipo,
          arquivo,
          miniatura,
          extensao,
          tamanho: asset.size ?? destino.size ?? 0,
          duracao,
          posicao: 0,
          adicionadaEm: Date.now(),
        };
        const midias = [midia, ...get().midias];
        set({ midias });
        salvar(midias);
        adicionadas += 1;
      } catch {
        recusadas.push(asset.name);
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
    for (const nome of [midia.arquivo, midia.miniatura, midia.legenda]) {
      if (!nome) continue;
      try {
        const f = new File(pasta(), nome);
        if (f.exists) f.delete();
      } catch {}
    }
    const midias = get().midias.filter((m) => m.id !== id);
    set({ midias });
    salvar(midias);
    useHistorico.getState().remover(id);
  },

  limpar: () => {
    try {
      const dir = new Directory(Paths.document, 'biblioteca');
      if (dir.exists) dir.delete();
    } catch {}
    for (const m of get().midias) useHistorico.getState().remover(m.id);
    set({ midias: [] });
    salvar([]);
  },

  definirLegenda: (id, uri, nome) => {
    const midia = get().midias.find((m) => m.id === id);
    if (!midia) return;
    try {
      const arquivo = `${id}-legenda.${extensaoDe(nome) || 'srt'}`;
      const destino = new File(pasta(), arquivo);
      if (destino.exists) destino.delete();
      if (midia.legenda && midia.legenda !== arquivo) {
        const antiga = new File(pasta(), midia.legenda);
        if (antiga.exists) antiga.delete();
      }
      new File(uri).copy(destino);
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
