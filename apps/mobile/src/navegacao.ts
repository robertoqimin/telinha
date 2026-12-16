import { router } from 'expo-router';
import * as st from '@telinha/core/sources/stremio';
import { limiteDeQualidadeAgora } from './hooks/useLimiteDeQualidade';
import { Continuar } from './store/continuar';
import { useFontes } from './store/fontes';
import { usePlaylists } from './store/playlists';
import { montarParaTocar, useReproducaoStremio } from './store/reproducaoStremio';
import { Channel, Midia } from '@telinha/core/types';

// Dois toques rápidos abririam dois players empilhados, com o de baixo tocando escondido.
let ultimaAbertura = 0;
function podeAbrir() {
  const agora = Date.now();
  if (agora - ultimaAbertura < 1000) return false;
  ultimaAbertura = agora;
  return true;
}

/** Abre o player e guarda a lista visível para trocar de canal deslizando. */
export function abrirCanal(canal: Channel, lista: Channel[]) {
  if (!podeAbrir()) return;
  usePlaylists.getState().definirFila(lista.map((c) => c.id));
  router.push({ pathname: '/player/[id]', params: { id: canal.id } });
}

/** Abre um vídeo ou áudio da biblioteca (retoma de onde parou). */
export function abrirMidia(midia: Midia) {
  if (!podeAbrir()) return;
  router.push({ pathname: '/midia/[id]', params: { id: midia.id } });
}

/** Episódios e vídeos tocam direto; séries e filmes abrem a tela de detalhes. */
export function abrirItemJellyfin(servidor: string, item: { Id: string; Type: string }) {
  if (item.Type === 'Episode' || item.Type === 'Video') {
    assistirJellyfin(servidor, item.Id);
    return;
  }
  router.push({ pathname: '/jellyfin/item', params: { servidor, id: item.Id } });
}

export function assistirJellyfin(servidor: string, id: string) {
  if (!podeAbrir()) return;
  router.push({ pathname: '/jellyfin/assistir', params: { servidor, id } });
}

export function abrirBibliotecaJellyfin(servidor: string, biblioteca: { Id: string; Name: string; CollectionType?: string }) {
  router.push({
    pathname: '/jellyfin/biblioteca',
    params: { servidor, id: biblioteca.Id, nome: biblioteca.Name, tipo: biblioteca.CollectionType ?? '' },
  });
}

export function abrirMetaStremio(addon: string, item: { id: string; type: string }) {
  router.push({ pathname: '/stremio/item', params: { addon, tipo: item.type, id: item.id } });
}

export function abrirCatalogoStremio(addon: string, catalogo: { type: string; id: string; name?: string }) {
  router.push({ pathname: '/stremio/catalogo', params: { addon, tipo: catalogo.type, id: catalogo.id, nome: catalogo.name ?? '' } });
}

/** Lista os links de vídeo de um filme ou episódio, de todos os add-ons. */
export function abrirLinksStremio(params: {
  addon: string;
  tipo: string;
  videoId: string;
  metaId: string;
  nome: string;
  rotulo?: string;
  imagem?: string;
}) {
  router.push({ pathname: '/stremio/links', params: { ...params, rotulo: params.rotulo ?? '', imagem: params.imagem ?? '' } });
}

/**
 * Continua de onde parou. Jellyfin toca direto; add-on procura de novo o mesmo link
 * (os links costumam expirar) e, sem ele, abre a lista de links do episódio.
 */
/** Página da série (episódios) ou do filme de um item de "Continuar", em vez de tocar direto. */
export function abrirPaginaDoContinuar(c: Continuar) {
  if (c.fonte === 'jellyfin') router.push({ pathname: '/jellyfin/item', params: { servidor: c.fonteId, id: c.metaId } });
  else abrirMetaStremio(c.fonteId, { id: c.metaId, type: c.tipo === 'serie' ? 'series' : 'movie' });
}

/**
 * Nos dados móveis: o link de antes passa do limite de qualidade e existe outro que cabe nele.
 * Aí a lista de links abre (com o mais leve no topo) em vez de tocar o pesado direto.
 */
async function trocarPorMaisLeve(links: st.StreamDoAddon[], atual: st.StreamDoAddon) {
  const { altura } = await limiteDeQualidadeAgora();
  const alturaAtual = st.resolucaoDoStream(atual);
  if (!altura || !alturaAtual || alturaAtual <= altura) return false;
  return !!st.ordenarStreamsPeloLimite(links, altura).recomendado;
}

export async function continuarAssistindo(c: Continuar) {
  if (c.fonte === 'jellyfin') {
    assistirJellyfin(c.fonteId, c.videoId);
    return;
  }
  if (!podeAbrir()) return;
  const tipo = c.tipo === 'filme' ? 'movie' : 'series';
  const contexto = { videoId: c.videoId, metaId: c.metaId, tipo, addonId: c.fonteId, nome: c.nome, rotulo: c.rotulo, imagem: c.poster };
  try {
    const addons = useFontes.getState().addons;
    const [links, meta] = await Promise.all([st.streams(addons, tipo, c.videoId), st.meta(addons, tipo, c.metaId, c.fonteId)]);
    const igual = c.link ? st.linkEquivalente(links, c.link) : undefined;
    if (igual && !(await trocarPorMaisLeve(links, igual))) {
      useReproducaoStremio.getState().definir(montarParaTocar(igual, contexto, meta));
      router.push('/stremio/assistir');
      return;
    }
  } catch {}
  router.push({
    pathname: '/stremio/links',
    params: { addon: c.fonteId, tipo, videoId: c.videoId, metaId: c.metaId, nome: c.nome, rotulo: c.rotulo ?? '', imagem: c.poster ?? '' },
  });
}
