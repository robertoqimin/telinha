import { ErroAmigavel } from './erro';
import { ordenarPeloLimite, resolucaoDoTexto } from '../qualidade';

/**
 * Add-ons do Stremio: servidores HTTP que respondem JSON.
 * Protocolo: https://github.com/Stremio/stremio-addon-sdk/blob/master/docs/protocol.md
 */

export type Extra = { name: string; isRequired?: boolean; options?: string[] };

export type Catalogo = {
  type: string;
  id: string;
  name?: string;
  extra?: Extra[];
  extraSupported?: string[];
  extraRequired?: string[];
};

type Recurso = string | { name: string; types?: string[]; idPrefixes?: string[] };

export type Manifesto = {
  id: string;
  name: string;
  version?: string;
  description?: string;
  logo?: string;
  background?: string;
  types?: string[];
  resources?: Recurso[];
  idPrefixes?: string[];
  catalogs?: Catalogo[];
  behaviorHints?: { adult?: boolean; configurationRequired?: boolean; configurable?: boolean };
};

export type AddonStremio = {
  /** id do manifesto + endereço, para poder ter o mesmo add-on com configurações diferentes. */
  id: string;
  /** Endereço base, sem o "/manifest.json" no fim. */
  url: string;
  manifesto: Manifesto;
  /** Nome que a pessoa deu (se renomeou). */
  nome?: string;
  adicionadoEm: number;
};

export type MetaPrevia = {
  id: string;
  type: string;
  name: string;
  poster?: string;
  posterShape?: 'poster' | 'square' | 'landscape' | string;
  background?: string;
  logo?: string;
  description?: string;
  releaseInfo?: string | number;
  imdbRating?: string;
  genres?: string[];
  runtime?: string;
};

export type Video = {
  id: string;
  title?: string;
  name?: string;
  season?: number;
  episode?: number;
  number?: number;
  released?: string;
  thumbnail?: string;
  overview?: string;
  description?: string;
};

export type Meta = MetaPrevia & { videos?: Video[] };

export type Stream = {
  url?: string;
  ytId?: string;
  infoHash?: string;
  fileIdx?: number;
  externalUrl?: string;
  /** Legendas que vêm junto do link. */
  subtitles?: LegendaStremio[];
  name?: string;
  title?: string;
  description?: string;
  behaviorHints?: {
    notWebReady?: boolean;
    bingeGroup?: string;
    proxyHeaders?: { request?: Record<string, string> };
    filename?: string;
  };
};

export type StreamDoAddon = Stream & { addonId: string; addonNome: string };

export type LegendaStremio = { id?: string; url: string; lang?: string };
export type LegendaDoAddon = LegendaStremio & { addonNome: string };

export class ErroStremio extends ErroAmigavel {}

const TEMPO_LIMITE_MS = 15000;

export function nomeDoAddon(a: AddonStremio) {
  return a.nome || a.manifesto.name || 'Add-on';
}

/** Aceita o link do manifesto, o link "stremio://" do botão Instalar, ou só o endereço base. */
export function enderecoDoManifesto(texto: string) {
  let url = texto.trim();
  if (!url) return '';
  url = url.replace(/^stremio:\/\//i, 'https://');
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  url = url.replace(/#.*$/, '');
  if (!/\/manifest\.json(\?.*)?$/i.test(url)) url = `${url.replace(/\/+$/, '')}/manifest.json`;
  return url;
}

async function pegarJson<T>(url: string): Promise<T> {
  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
  // O limite vale até o fim da leitura: um add-on lento pode mandar os cabeçalhos e travar no corpo.
  try {
    let resp: Response;
    try {
      resp = await fetch(url, { headers: { Accept: 'application/json' }, signal: controle.signal });
    } catch {
      throw new ErroStremio('Não consegui falar com o add-on. Confira o link e a internet.');
    }
    if (resp.status === 404) throw new ErroStremio('O add-on não tem isso (404).');
    if (!resp.ok) throw new ErroStremio(`O add-on respondeu com erro (${resp.status}).`);
    try {
      return (await resp.json()) as T;
    } catch {
      if (controle.signal.aborted) throw new ErroStremio('O add-on demorou demais para responder.');
      throw new ErroStremio('A resposta do add-on veio num formato que não entendi.');
    }
  } finally {
    clearTimeout(limite);
  }
}

/** Baixa e confere o manifesto. Devolve o add-on pronto para salvar. */
export async function instalar(texto: string): Promise<AddonStremio> {
  const link = enderecoDoManifesto(texto);
  if (!link) throw new ErroStremio('Cole o link do add-on (termina em manifest.json).');
  const manifesto = await pegarJson<Manifesto>(link).catch((e) => {
    throw e instanceof ErroStremio && /404/.test(e.message)
      ? new ErroStremio('Não achei um add-on nesse link. Ele deve terminar em /manifest.json.')
      : e;
  });
  if (!manifesto?.id || !manifesto.name || !Array.isArray(manifesto.resources)) {
    throw new ErroStremio('Esse link não é de um add-on do Stremio.');
  }
  if (manifesto.behaviorHints?.configurationRequired) {
    throw new ErroStremio('Esse add-on precisa ser configurado antes. Configure no site dele e cole o link gerado.');
  }
  const url = link.replace(/\/manifest\.json(\?.*)?$/i, '');
  return { id: `${manifesto.id}@${url}`, url, manifesto, adicionadoEm: Date.now() };
}

/** Atualiza o manifesto salvo (catálogos e recursos podem mudar). */
export async function atualizarManifesto(a: AddonStremio): Promise<AddonStremio> {
  const manifesto = await pegarJson<Manifesto>(`${a.url}/manifest.json`);
  return manifesto?.id ? { ...a, manifesto } : a;
}

function extrasDo(c: Catalogo): Extra[] {
  if (c.extra?.length) return c.extra;
  const obrigatorios = c.extraRequired ?? [];
  return (c.extraSupported ?? []).map((name) => ({ name, isRequired: obrigatorios.includes(name) }));
}

export function aceitaBusca(c: Catalogo) {
  return extrasDo(c).some((e) => e.name === 'search');
}

/** Catálogo que só funciona com algo obrigatório (ex.: só busca); não aparece como faixa. */
export function exigeExtra(c: Catalogo) {
  return extrasDo(c).some((e) => e.isRequired);
}

export function aceitaPaginacao(c: Catalogo) {
  return extrasDo(c).some((e) => e.name === 'skip');
}

/** Catálogos que viram faixas na Biblioteca. */
export function catalogosDeVitrine(a: AddonStremio) {
  return (a.manifesto.catalogs ?? []).filter((c) => !exigeExtra(c));
}

export function catalogosDeBusca(a: AddonStremio) {
  return (a.manifesto.catalogs ?? []).filter(aceitaBusca);
}

export function temCatalogos(a: AddonStremio) {
  return (a.manifesto.catalogs ?? []).length > 0;
}

const parte = (s: string) => encodeURIComponent(s);

export async function catalogo(a: AddonStremio, c: Catalogo, extra: { skip?: number; search?: string; genre?: string } = {}) {
  const pares: string[] = [];
  if (extra.genre) pares.push(`genre=${parte(extra.genre)}`);
  if (extra.search) pares.push(`search=${parte(extra.search)}`);
  if (extra.skip) pares.push(`skip=${extra.skip}`);
  const sufixo = pares.length ? `/${pares.join('&')}` : '';
  const r = await pegarJson<{ metas?: MetaPrevia[] }>(`${a.url}/catalog/${parte(c.type)}/${parte(c.id)}${sufixo}.json`);
  // Alguns add-ons repetem o mesmo título no catálogo; as listas usam o id como chave.
  const vistos = new Set<string>();
  return (r.metas ?? []).filter((m) => m && m.id && m.name && !vistos.has(m.id) && !!vistos.add(m.id));
}

/** O add-on responde por esse recurso para esse tipo e id? (segue as regras do manifesto) */
export function atende(a: AddonStremio, recurso: 'meta' | 'stream' | 'subtitles', tipo: string, id: string) {
  const m = a.manifesto;
  for (const r of m.resources ?? []) {
    const nome = typeof r === 'string' ? r : r.name;
    if (nome !== recurso) continue;
    const tipos = (typeof r === 'string' ? undefined : r.types) ?? m.types ?? [];
    const prefixos = (typeof r === 'string' ? undefined : r.idPrefixes) ?? m.idPrefixes;
    if (tipos.length && !tipos.includes(tipo)) continue;
    if (prefixos?.length && !prefixos.some((p) => id.startsWith(p))) continue;
    return true;
  }
  return false;
}

/**
 * Detalhes de um item. Tenta primeiro o add-on de onde ele veio e depois os outros
 * (ex.: um catálogo com ids do IMDb e outro add-on que tem os detalhes).
 */
const cacheMeta = new Map<string, { em: number; meta: Meta }>();
const VALIDADE_META_MS = 10 * 60_000;

export async function meta(addons: AddonStremio[], tipo: string, id: string, preferido?: string): Promise<Meta | undefined> {
  // Sem add-ons ainda (a lista carrega do disco logo depois): não procura nem guarda nada,
  // senão o Cinemeta respondia primeiro e ficava no lugar dos detalhes do add-on de origem.
  if (!addons.length) return undefined;
  const chave = `${preferido ? decodificado(preferido) : ''}|${tipo}/${id}`;
  const salvo = cacheMeta.get(chave);
  if (salvo && Date.now() - salvo.em < VALIDADE_META_MS) return salvo.meta;
  const achado = await buscarMeta(addons, tipo, id, preferido);
  if (achado) cacheMeta.set(chave, { em: Date.now(), meta: achado });
  return achado;
}

function decodificado(texto: string) {
  try {
    return decodeURIComponent(texto);
  } catch {
    return texto;
  }
}

/**
 * O id do add-on leva o endereço dele, que pode ter "%7C" e afins; o Expo Router decodifica os
 * parâmetros mais uma vez, e "%7C" chega como "|". Compara os dois jeitos.
 */
export function mesmoAddon(id: string, outro: string | undefined) {
  return !!outro && (id === outro || decodificado(id) === decodificado(outro));
}

/** Add-on de detalhes que o Stremio já traz instalado; cobre os ids do IMDb ("tt…"). */
const CINEMETA = 'https://v3-cinemeta.strem.io';

/** O add-on dá detalhes desse tipo, para qualquer id? (sem olhar os prefixos do manifesto) */
function temMeta(a: AddonStremio, tipo: string) {
  const m = a.manifesto;
  return (m.resources ?? []).some((r) => {
    if ((typeof r === 'string' ? r : r.name) !== 'meta') return false;
    const tipos = (typeof r === 'string' ? undefined : r.types) ?? m.types ?? [];
    return !tipos.length || tipos.includes(tipo);
  });
}

async function pedirMeta(url: string, tipo: string, id: string): Promise<Meta | undefined> {
  try {
    const r = await pegarJson<{ meta?: Meta }>(`${url}/meta/${parte(tipo)}/${parte(id)}.json`);
    // Alguns add-ons respondem sem o "id" (só "imdb_id"); o pedido já diz qual é.
    if (r.meta && (r.meta.id || r.meta.name)) return { ...r.meta, id: r.meta.id || id, type: r.meta.type || tipo };
  } catch {}
  return undefined;
}

/**
 * Detalhes de um item: primeiro nos add-ons que dizem atender esse id (o de origem antes);
 * depois no de origem mesmo que ele não declare esse prefixo (há add-ons que atendem mais do que dizem);
 * por fim, para ids do IMDb, no Cinemeta, como o Stremio faz.
 */
async function buscarMeta(addons: AddonStremio[], tipo: string, id: string, preferido?: string): Promise<Meta | undefined> {
  const ordem = [...addons].sort((x, y) => Number(mesmoAddon(y.id, preferido)) - Number(mesmoAddon(x.id, preferido)));
  for (const a of ordem) {
    if (!atende(a, 'meta', tipo, id)) continue;
    const achado = await pedirMeta(a.url, tipo, id);
    if (achado) return achado;
  }
  const origem = addons.find((a) => mesmoAddon(a.id, preferido));
  if (origem && !atende(origem, 'meta', tipo, id) && temMeta(origem, tipo)) {
    const achado = await pedirMeta(origem.url, tipo, id);
    if (achado) return achado;
  }
  if (/^tt\d+$/.test(id) && (tipo === 'movie' || tipo === 'series')) return pedirMeta(CINEMETA, tipo, id);
  return undefined;
}

/** Links de vídeo de todos os add-ons que atendem esse item, juntos. */
export async function streams(addons: AddonStremio[], tipo: string, videoId: string) {
  const respostas = await Promise.all(
    addons
      .filter((a) => atende(a, 'stream', tipo, videoId))
      .map(async (a) => {
        try {
          const r = await pegarJson<{ streams?: Stream[] }>(`${a.url}/stream/${parte(tipo)}/${parte(videoId)}.json`);
          return (r.streams ?? []).map((s): StreamDoAddon => ({ ...s, addonId: a.id, addonNome: nomeDoAddon(a) }));
        } catch {
          return [];
        }
      }),
  );
  return respostas.flat();
}

/** Legendas de todos os add-ons de legenda (ex.: OpenSubtitles) para um vídeo. */
export async function legendas(addons: AddonStremio[], tipo: string, videoId: string): Promise<LegendaDoAddon[]> {
  const respostas = await Promise.all(
    addons
      .filter((a) => atende(a, 'subtitles', tipo, videoId))
      .map(async (a) => {
        try {
          const r = await pegarJson<{ subtitles?: LegendaStremio[] }>(`${a.url}/subtitles/${parte(tipo)}/${parte(videoId)}.json`);
          return (r.subtitles ?? []).filter((l) => l?.url).map((l) => ({ ...l, addonNome: nomeDoAddon(a) }));
        } catch {
          return [];
        }
      }),
  );
  return respostas.flat();
}

/**
 * Para o próximo episódio: o link "equivalente" ao que está tocando
 * (mesmo bingeGroup, como no Stremio; senão o mesmo add-on com o mesmo nome).
 */
export function linkEquivalente(lista: StreamDoAddon[], atual: { addonId: string; bingeGroup?: string; nome?: string }) {
  const tocaveis = lista.filter((s) => comoTocar(s) === 'player');
  if (atual.bingeGroup) {
    const mesmo = tocaveis.find((s) => s.behaviorHints?.bingeGroup === atual.bingeGroup);
    if (mesmo) return mesmo;
  }
  return (
    tocaveis.find((s) => s.addonId === atual.addonId && (s.name ?? '') === (atual.nome ?? '')) ??
    (tocaveis.length === 1 ? tocaveis[0] : undefined)
  );
}

export type ComoTocar = 'player' | 'youtube' | 'externo' | 'torrent' | 'desconhecido';

export function comoTocar(s: Stream): ComoTocar {
  if (s.url && /^https?:\/\//i.test(s.url)) return 'player';
  if (s.ytId) return 'youtube';
  // Só páginas da web: outros esquemas (intent://, apps instalados...) viriam direto do add-on.
  if (s.externalUrl && /^https?:\/\//i.test(s.externalUrl)) return 'externo';
  if (s.infoHash) return 'torrent';
  return 'desconhecido';
}

export function ordenarStreams(lista: StreamDoAddon[]) {
  const peso: Record<ComoTocar, number> = { player: 0, youtube: 1, externo: 2, torrent: 3, desconhecido: 4 };
  return [...lista].sort((a, b) => peso[comoTocar(a)] - peso[comoTocar(b)]);
}

/** Resolução que o add-on escreveu no link ("1080p", "4K"…), em altura. */
export function resolucaoDoStream(s: Stream) {
  return resolucaoDoTexto([s.name, s.title, s.description, s.behaviorHints?.filename].filter(Boolean).join(' '));
}

/**
 * Para economizar dados: entre os links que tocam no app, os que cabem no limite de altura vêm
 * primeiro (o melhor deles é o recomendado) e os que passam dele vão para o fim. Os que não tocam
 * no app continuam depois de todos. Sem limite, a ordem não muda.
 */
export function ordenarStreamsPeloLimite(lista: StreamDoAddon[], limite: number | null | undefined) {
  const tocaveis = lista.filter((s) => comoTocar(s) === 'player');
  const resto = lista.filter((s) => comoTocar(s) !== 'player');
  const r = ordenarPeloLimite(tocaveis, resolucaoDoStream, limite);
  return { itens: [...r.itens, ...resto], recomendado: r.recomendado };
}

export function rotuloStream(s: Stream) {
  const nome = (s.name ?? '').replace(/\n/g, ' ').trim();
  const titulo = (s.title ?? s.description ?? s.behaviorHints?.filename ?? '').trim();
  return { nome: nome || 'Vídeo', detalhe: titulo };
}

export function tituloVideo(v: Video) {
  const ep = numeroVideo(v);
  return v.title || v.name || (ep != null ? `Episódio ${ep}` : 'Vídeo');
}

export function numeroVideo(v: Video) {
  return v.episode ?? v.number;
}

/** "T1E3" para episódios com temporada. */
export function rotuloVideo(v: Video) {
  const ep = numeroVideo(v);
  if (v.season && ep != null) return `T${v.season}E${ep}`;
  if (ep != null) return `E${ep}`;
  return '';
}

/** Agrupa os vídeos por temporada (temporada 0 = especiais, vai para o fim). */
export function temporadasDe(videos: Video[]) {
  const mapa = new Map<number, Video[]>();
  for (const v of videos) {
    const t = v.season ?? 0;
    if (!mapa.has(t)) mapa.set(t, []);
    mapa.get(t)!.push(v);
  }
  const numeros = [...mapa.keys()].sort((a, b) => (a === 0 ? 1 : b === 0 ? -1 : a - b));
  return numeros.map((n) => ({
    numero: n,
    nome: n === 0 ? (numeros.length === 1 ? 'Vídeos' : 'Especiais') : `Temporada ${n}`,
    videos: mapa.get(n)!.sort((a, b) => (numeroVideo(a) ?? 0) - (numeroVideo(b) ?? 0)),
  }));
}

export function proporcaoDoPoster(forma?: string) {
  return forma === 'landscape' ? 16 / 9 : forma === 'square' ? 1 : 2 / 3;
}
