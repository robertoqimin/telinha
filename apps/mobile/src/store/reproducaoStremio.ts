import { create } from 'zustand';
import { InfoVideo } from '../components/PaineisPlayer';
import * as st from '@telinha/core/sources/stremio';
import { LegendaStremio } from '@telinha/core/sources/stremio';
import { Progresso } from './progressoStremio';

/** Um episódio da série, para a lista do player. */
export type EpisodioFila = { videoId: string; titulo: string; rotulo?: string; imagem?: string };

/** O que o player de add-ons vai tocar (links e cabeçalhos não cabem bem nos parâmetros da rota). */
export type ParaTocar = {
  uri: string;
  headers?: Record<string, string>;
  titulo: string;
  subtitulo?: string;
  /** Dados para guardar onde a pessoa parou. */
  progresso: Omit<Progresso, 'posicao' | 'duracao' | 'atualizadoEm'>;
  /** De qual add-on e grupo veio o link (para achar o equivalente no próximo episódio). */
  link: { addonId: string; nome?: string; bingeGroup?: string };
  /** Imagem larga do item (para "Continuar" na Início). */
  fundo?: string;
  legendas?: LegendaStremio[];
  info?: InfoVideo;
  /** Todos os episódios da série, na ordem. */
  episodios?: EpisodioFila[];
};

export const useReproducaoStremio = create<{ atual?: ParaTocar; definir: (p: ParaTocar) => void }>((set) => ({
  atual: undefined,
  definir: (atual) => set({ atual }),
}));

/** Episódios da série na ordem (especiais no fim), para a lista do player. */
export function episodiosDe(meta?: st.Meta): EpisodioFila[] | undefined {
  if (!meta?.videos?.length || meta.type === 'movie') return undefined;
  return st.temporadasDe(meta.videos).flatMap((t) =>
    t.videos.map((v) => ({ videoId: v.id, titulo: st.tituloVideo(v), rotulo: st.rotuloVideo(v), imagem: v.thumbnail ?? meta.poster })),
  );
}

/** Junta tudo o que o player precisa para tocar um link de um filme ou episódio. */
export function montarParaTocar(s: st.StreamDoAddon, contexto: ParaTocar['progresso'], meta?: st.Meta): ParaTocar {
  const video = meta?.videos?.find((v) => v.id === contexto.videoId);
  const episodio = video ? [st.rotuloVideo(video), st.tituloVideo(video)].filter(Boolean).join(' · ') : undefined;
  const { nome, detalhe } = st.rotuloStream(s);
  return {
    uri: s.url!,
    headers: s.behaviorHints?.proxyHeaders?.request,
    titulo: contexto.nome,
    subtitulo: episodio,
    progresso: { ...contexto, rotulo: video ? st.rotuloVideo(video) : contexto.rotulo },
    link: { addonId: s.addonId, nome: s.name, bingeGroup: s.behaviorHints?.bingeGroup },
    legendas: s.subtitles,
    fundo: meta?.background,
    info: {
      titulo: meta?.name ?? contexto.nome,
      subtitulo: episodio,
      descricao: video?.overview || video?.description || meta?.description,
      imagem: meta?.poster ?? contexto.imagem,
      detalhes: [meta?.releaseInfo ? String(meta.releaseInfo) : '', meta?.imdbRating ? `★ ${meta.imdbRating}` : '', `${s.addonNome}: ${[nome, detalhe].filter(Boolean).join(' ').slice(0, 80)}`].filter(Boolean),
    },
    episodios: episodiosDe(meta),
  };
}

