import { ErroAmigavel } from './erro';

/** Um servidor Jellyfin onde a pessoa entrou com o próprio usuário. */
export type ServidorJellyfin = {
  id: string;
  nome: string;
  /** Endereço base, sem barra no fim (ex.: http://192.168.0.10:8096). */
  url: string;
  usuario: string;
  userId: string;
  /** Token de acesso devolvido no login. A senha nunca é guardada. */
  token: string;
  adicionadoEm: number;
};

export type TipoItem = 'Series' | 'Season' | 'Episode' | 'Movie' | 'Video' | 'Folder' | 'BoxSet' | string;

export type ItemJellyfin = {
  Id: string;
  Name: string;
  Type: TipoItem;
  CollectionType?: string;
  Overview?: string;
  ProductionYear?: number;
  OfficialRating?: string;
  CommunityRating?: number;
  RunTimeTicks?: number;
  IndexNumber?: number;
  ParentIndexNumber?: number;
  SeriesId?: string;
  SeriesName?: string;
  SeasonId?: string;
  Genres?: string[];
  ImageTags?: Record<string, string>;
  BackdropImageTags?: string[];
  ParentBackdropItemId?: string;
  ParentBackdropImageTags?: string[];
  SeriesPrimaryImageTag?: string;
  ParentThumbItemId?: string;
  UserData?: {
    PlaybackPositionTicks?: number;
    Played?: boolean;
    PlayedPercentage?: number;
    UnplayedItemCount?: number;
    /** Data ISO da última vez que foi assistido (em qualquer aparelho). */
    LastPlayedDate?: string;
  };
};

type Lista<T> = { Items: T[]; TotalRecordCount: number };

export class ErroJellyfin extends ErroAmigavel {}

/** Quem está pedindo ao servidor. Cada app (celular, desktop) informa o seu ao iniciar. */
export type AparelhoJellyfin = {
  /** Nome que aparece na lista de aparelhos do Jellyfin. */
  nome: string;
  /** Versão do Telinha. */
  versao: string;
  /** 'android', 'ios', 'web'... Decide quais formatos pedir ao servidor. */
  plataforma: string;
};

let aparelho: AparelhoJellyfin = { nome: 'Telinha', versao: '0.1.0', plataforma: 'android' };

export function configurarAparelho(dados: AparelhoJellyfin) {
  aparelho = dados;
}
const TICKS_POR_SEGUNDO = 10_000_000;
const TEMPO_LIMITE_MS = 15000;

export const ticksParaSegundos = (ticks?: number) => (ticks ? ticks / TICKS_POR_SEGUNDO : 0);
export const segundosParaTicks = (s: number) => Math.round(Math.max(0, s) * TICKS_POR_SEGUNDO);

/** Campos pedidos em toda listagem de itens. */
const CAMPOS = 'Overview,Genres,ProductionYear,OfficialRating,CommunityRating,RunTimeTicks,PrimaryImageAspectRatio';

/** Tira espaços, o "#/home" e o "/web" que vêm quando a pessoa cola o link do navegador. */
function limparEndereco(texto: string) {
  return texto
    .trim()
    .replace(/#.*$/, '')
    .replace(/\?.*$/, '')
    .replace(/\/+$/, '')
    .replace(/\/web(\/index\.html)?$/i, '')
    .replace(/\/+$/, '');
}

/**
 * Endereços a tentar, na ordem. Sem "http(s)://", tenta HTTPS e depois HTTP
 * (servidores caseiros costumam ser só HTTP, ex.: 192.168.0.10:8096).
 */
export function enderecosPossiveis(texto: string) {
  const url = limparEndereco(texto);
  if (!url) return [];
  if (/^https?:\/\//i.test(url)) return [url];
  return [`https://${url}`, `http://${url}`];
}

function cabecalhoAuth(deviceId: string, token?: string) {
  const nome = (aparelho.nome || aparelho.plataforma).replace(/"/g, '');
  const partes = [
    'Client="Telinha"',
    `Device="${nome}"`,
    `DeviceId="${deviceId}"`,
    `Version="${aparelho.versao}"`,
  ];
  if (token) partes.push(`Token="${token}"`);
  return `MediaBrowser ${partes.join(', ')}`;
}

async function pedir<T>(
  base: string,
  caminho: string,
  opcoes: { deviceId: string; token?: string; metodo?: 'GET' | 'POST'; corpo?: unknown; query?: Record<string, string | number | boolean | undefined> },
): Promise<T> {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(opcoes.query ?? {})) if (v !== undefined && v !== '') params.set(k, String(v));
  const qs = params.toString();
  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
  // O limite vale até o fim da leitura: um servidor lento pode mandar os cabeçalhos e travar no corpo.
  try {
    let resp: Response;
    try {
      resp = await fetch(`${base}${caminho}${qs ? `?${qs}` : ''}`, {
        method: opcoes.metodo ?? 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: cabecalhoAuth(opcoes.deviceId, opcoes.token),
          ...(opcoes.corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        },
        body: opcoes.corpo !== undefined ? JSON.stringify(opcoes.corpo) : undefined,
        signal: controle.signal,
      });
    } catch {
      throw new ErroJellyfin('Não consegui falar com o servidor. Confira o endereço e a internet.');
    }
    if (resp.status === 401) throw new ErroJellyfin('Usuário ou senha incorretos, ou o acesso expirou. Entre de novo.');
    if (!resp.ok) throw new ErroJellyfin(`O servidor respondeu com erro (${resp.status}).`);
    let texto: string;
    try {
      texto = await resp.text();
    } catch {
      throw new ErroJellyfin(controle.signal.aborted ? 'O servidor demorou demais para responder.' : 'Não consegui ler a resposta do servidor.');
    }
    try {
      return (texto ? JSON.parse(texto) : {}) as T;
    } catch {
      throw new ErroJellyfin('Esse endereço não parece ser de um servidor Jellyfin.');
    }
  } finally {
    clearTimeout(limite);
  }
}

/** Nome e versão do servidor (não precisa de login). Também serve para validar o endereço. */
export async function infoPublica(url: string, deviceId: string) {
  const info = await pedir<{ ServerName?: string; Version?: string; ProductName?: string; Id?: string }>(
    url,
    '/System/Info/Public',
    { deviceId },
  ).catch((e) => {
    throw e instanceof ErroJellyfin && /erro \(404\)/.test(e.message)
      ? new ErroJellyfin('Esse endereço não parece ser de um servidor Jellyfin.')
      : e;
  });
  if (!info.Id) throw new ErroJellyfin('Esse endereço não parece ser de um servidor Jellyfin.');
  return info;
}

/** Faz login com usuário e senha e devolve o servidor pronto para salvar. */
export async function entrar(endereco: string, usuario: string, senha: string, deviceId: string): Promise<ServidorJellyfin> {
  const candidatos = enderecosPossiveis(endereco);
  if (!candidatos.length) throw new ErroJellyfin('Digite o endereço do servidor.');
  if (!usuario.trim()) throw new ErroJellyfin('Digite o seu usuário.');
  let url = '';
  let info: Awaited<ReturnType<typeof infoPublica>> | undefined;
  let ultimoErro: unknown;
  for (const c of candidatos) {
    try {
      info = await infoPublica(c, deviceId);
      url = c;
      break;
    } catch (e) {
      ultimoErro = e;
    }
  }
  if (!info) throw ultimoErro;
  const r = await pedir<{ AccessToken: string; User: { Id: string; Name: string } }>(url, '/Users/AuthenticateByName', {
    deviceId,
    metodo: 'POST',
    corpo: { Username: usuario.trim(), Pw: senha },
  });
  return {
    id: `jf-${info.Id}-${r.User.Id}`,
    nome: info.ServerName || 'Jellyfin',
    url,
    usuario: r.User.Name,
    userId: r.User.Id,
    token: r.AccessToken,
    adicionadoEm: Date.now(),
  };
}

/** Avisa o servidor para encerrar a sessão deste aparelho (o token deixa de valer). */
export async function sair(s: ServidorJellyfin, deviceId: string) {
  await pedir(s.url, '/Sessions/Logout', { deviceId, token: s.token, metodo: 'POST' }).catch(() => {});
}

function api(s: ServidorJellyfin, deviceId: string) {
  return <T>(caminho: string, query?: Record<string, string | number | boolean | undefined>, metodo?: 'GET' | 'POST', corpo?: unknown) =>
    pedir<T>(s.url, caminho, { deviceId, token: s.token, query, metodo, corpo });
}

/** As bibliotecas do usuário (Séries, Filmes…), sem música, fotos e livros. */
export async function bibliotecas(s: ServidorJellyfin, deviceId: string) {
  const r = await api(s, deviceId)<Lista<ItemJellyfin>>('/UserViews', { userId: s.userId });
  const deVideo = ['tvshows', 'movies', 'homevideos', 'mixed', 'boxsets', undefined, ''];
  return r.Items.filter((v) => deVideo.includes(v.CollectionType));
}

function tiposDa(colecao?: string) {
  if (colecao === 'tvshows') return 'Series';
  if (colecao === 'movies') return 'Movie';
  if (colecao === 'boxsets') return 'BoxSet';
  return 'Series,Movie,Video';
}

/** Itens de uma biblioteca, em ordem alfabética ou de adição. */
export async function itensDaBiblioteca(
  s: ServidorJellyfin,
  deviceId: string,
  biblioteca: { Id: string; CollectionType?: string },
  opcoes: { recentes?: boolean; limite?: number; inicio?: number; busca?: string } = {},
) {
  return api(s, deviceId)<Lista<ItemJellyfin>>('/Items', {
    userId: s.userId,
    ParentId: biblioteca.Id,
    Recursive: true,
    IncludeItemTypes: tiposDa(biblioteca.CollectionType),
    Fields: CAMPOS,
    SortBy: opcoes.recentes ? 'DateCreated,SortName' : 'SortName',
    SortOrder: opcoes.recentes ? 'Descending' : 'Ascending',
    Limit: opcoes.limite,
    StartIndex: opcoes.inicio,
    SearchTerm: opcoes.busca,
    EnableTotalRecordCount: true,
    ImageTypeLimit: 1,
  });
}

/** Busca séries e filmes em todas as bibliotecas do servidor (usada na busca da Início). */
export async function buscar(s: ServidorJellyfin, deviceId: string, termo: string, limite = 20) {
  const r = await api(s, deviceId)<Lista<ItemJellyfin>>('/Items', {
    userId: s.userId,
    Recursive: true,
    SearchTerm: termo,
    IncludeItemTypes: 'Series,Movie,Video',
    Fields: CAMPOS,
    Limit: limite,
    ImageTypeLimit: 1,
  });
  return r.Items;
}

/** Filmes e episódios começados e não terminados. */
export async function continuarAssistindo(s: ServidorJellyfin, deviceId: string) {
  const r = await api(s, deviceId)<Lista<ItemJellyfin>>('/UserItems/Resume', {
    userId: s.userId,
    MediaTypes: 'Video',
    Fields: CAMPOS,
    Limit: 16,
    ImageTypeLimit: 1,
  });
  return r.Items;
}

export async function item(s: ServidorJellyfin, deviceId: string, id: string) {
  return api(s, deviceId)<ItemJellyfin>(`/Items/${encodeURIComponent(id)}`, { userId: s.userId });
}

export async function temporadas(s: ServidorJellyfin, deviceId: string, serieId: string) {
  const r = await api(s, deviceId)<Lista<ItemJellyfin>>(`/Shows/${encodeURIComponent(serieId)}/Seasons`, {
    userId: s.userId,
    Fields: CAMPOS,
  });
  return r.Items;
}

export async function episodios(s: ServidorJellyfin, deviceId: string, serieId: string, temporadaId?: string) {
  const r = await api(s, deviceId)<Lista<ItemJellyfin>>(`/Shows/${encodeURIComponent(serieId)}/Episodes`, {
    userId: s.userId,
    seasonId: temporadaId,
    Fields: CAMPOS,
  });
  return r.Items;
}

/** Próximo episódio a assistir de uma série. */
export async function proximoEpisodio(s: ServidorJellyfin, deviceId: string, serieId: string) {
  const r = await api(s, deviceId)<Lista<ItemJellyfin>>('/Shows/NextUp', {
    userId: s.userId,
    seriesId: serieId,
    Fields: CAMPOS,
    Limit: 1,
  });
  return r.Items[0];
}

type Imagem = 'Primary' | 'Backdrop' | 'Thumb' | 'Logo';

/** Link da imagem de um item (as imagens do Jellyfin são públicas, não precisam de token). */
export function urlImagem(s: ServidorJellyfin, id: string, tipo: Imagem = 'Primary', opcoes: { largura?: number; tag?: string } = {}) {
  const params = new URLSearchParams({ quality: '85', fillWidth: String(opcoes.largura ?? 400) });
  if (opcoes.tag) params.set('tag', opcoes.tag);
  const sufixo = tipo === 'Backdrop' ? 'Backdrop/0' : tipo;
  return `${s.url}/Items/${encodeURIComponent(id)}/Images/${sufixo}?${params}`;
}

/** Pôster do item; episódios sem imagem própria usam o da série. */
export function poster(s: ServidorJellyfin, i: ItemJellyfin, largura = 300) {
  if (i.ImageTags?.Primary) return urlImagem(s, i.Id, 'Primary', { largura, tag: i.ImageTags.Primary });
  if (i.SeriesId && i.SeriesPrimaryImageTag) return urlImagem(s, i.SeriesId, 'Primary', { largura, tag: i.SeriesPrimaryImageTag });
  return undefined;
}

/** Imagem larga (16:9) para episódios e para o fundo da tela de detalhes. */
export function imagemLarga(s: ServidorJellyfin, i: ItemJellyfin, largura = 640) {
  if (i.Type === 'Episode' && i.ImageTags?.Primary) return urlImagem(s, i.Id, 'Primary', { largura, tag: i.ImageTags.Primary });
  if (i.BackdropImageTags?.length) return urlImagem(s, i.Id, 'Backdrop', { largura, tag: i.BackdropImageTags[0] });
  if (i.ParentBackdropItemId && i.ParentBackdropImageTags?.length)
    return urlImagem(s, i.ParentBackdropItemId, 'Backdrop', { largura, tag: i.ParentBackdropImageTags[0] });
  if (i.ImageTags?.Thumb) return urlImagem(s, i.Id, 'Thumb', { largura, tag: i.ImageTags.Thumb });
  return poster(s, i, largura);
}

/** Formatos que cada plataforma toca direto. O resto o servidor converte para HLS (H.264 + AAC), que toca em todas. */
const FORMATOS: Record<string, { containers: string; video: string; audio: string }> = {
  ios: { containers: 'mp4,m4v,mov', video: 'h264,hevc', audio: 'aac,mp3,ac3,eac3,opus,flac' },
  android: { containers: 'mp4,m4v,mov,mkv,webm', video: 'h264,hevc,vp8,vp9,av1', audio: 'aac,mp3,ac3,eac3,opus,flac' },
  // Navegador e desktop (Chromium): sem HEVC no Linux e sem AC3/E-AC3.
  web: { containers: 'mp4,m4v,mov,mkv,webm', video: 'h264,vp8,vp9,av1', audio: 'aac,mp3,opus,flac' },
};

/**
 * `limiteBitrate`: para economizar dados. Vale também para o arquivo original (MaxStaticBitrate),
 * senão o servidor mandaria o original pesado em vez de converter para uma versão menor.
 */
function perfilDoAparelho(limiteBitrate?: number) {
  const { containers, video, audio } = FORMATOS[aparelho.plataforma] ?? FORMATOS.android;
  return {
    MaxStreamingBitrate: limiteBitrate ?? 40_000_000,
    MaxStaticBitrate: limiteBitrate ?? 100_000_000,
    DirectPlayProfiles: [{ Container: containers, Type: 'Video', VideoCodec: video, AudioCodec: audio }],
    TranscodingProfiles: [
      {
        Container: 'ts',
        Type: 'Video',
        Protocol: 'hls',
        VideoCodec: 'h264',
        AudioCodec: 'aac',
        Context: 'Streaming',
        MaxAudioChannels: '2',
        BreakOnNonKeyFrames: true,
      },
    ],
    ContainerProfiles: [],
    CodecProfiles: [],
    // Legendas em texto vêm como arquivo à parte (o app desenha); as de imagem (PGS) ficam de fora.
    SubtitleProfiles: [
      { Format: 'vtt', Method: 'External' },
      { Format: 'srt', Method: 'External' },
      { Format: 'subrip', Method: 'External' },
    ],
  };
}

export type LegendaJellyfin = { indice: number; url: string; idioma?: string; rotulo: string; padrao: boolean; forcada: boolean };

type StreamDeMidia = {
  Type: string;
  Index: number;
  Width?: number;
  Height?: number;
  Language?: string;
  DisplayTitle?: string;
  Title?: string;
  IsDefault?: boolean;
  IsForced?: boolean;
  DeliveryMethod?: string;
  DeliveryUrl?: string;
};

export type Reproducao = {
  uri: string;
  legendas: LegendaJellyfin[];
  hls: boolean;
  playSessionId?: string;
  mediaSourceId: string;
  metodo: 'DirectPlay' | 'Transcode';
  /** Altura do vídeo original (lado menor), quando o servidor informa. */
  altura?: number;
};

/**
 * Pergunta ao servidor como tocar o item neste celular e devolve o link do vídeo.
 * Com `limiteBitrate` (bits por segundo), o servidor converte para uma versão que caiba nele.
 */
export async function prepararReproducao(
  s: ServidorJellyfin,
  deviceId: string,
  id: string,
  inicioS = 0,
  limiteBitrate?: number,
): Promise<Reproducao> {
  const r = await api(s, deviceId)<{
    PlaySessionId?: string;
    MediaSources?: { Id: string; Container?: string; SupportsDirectPlay?: boolean; TranscodingUrl?: string; MediaStreams?: StreamDeMidia[] }[];
    ErrorCode?: string;
  }>(
    `/Items/${encodeURIComponent(id)}/PlaybackInfo`,
    { userId: s.userId, StartTimeTicks: segundosParaTicks(inicioS), AutoOpenLiveStream: true },
    'POST',
    { DeviceProfile: perfilDoAparelho(limiteBitrate) },
  );
  const fonte = r.MediaSources?.[0];
  if (!fonte) throw new ErroJellyfin(r.ErrorCode ? `O servidor não deixou tocar (${r.ErrorCode}).` : 'Esse item não tem vídeo.');
  const legendas = legendasDe(s, fonte.MediaStreams ?? []);
  const video = fonte.MediaStreams?.find((m) => m.Type === 'Video');
  const altura = video?.Width && video.Height ? Math.min(video.Width, video.Height) : video?.Height;

  if (fonte.SupportsDirectPlay || !fonte.TranscodingUrl) {
    const params = new URLSearchParams({ static: 'true', mediaSourceId: fonte.Id, api_key: s.token, deviceId });
    if (r.PlaySessionId) params.set('playSessionId', r.PlaySessionId);
    return {
      uri: `${s.url}/Videos/${encodeURIComponent(id)}/stream?${params}`,
      hls: false,
      legendas,
      playSessionId: r.PlaySessionId,
      mediaSourceId: fonte.Id,
      metodo: 'DirectPlay',
      altura,
    };
  }
  // O link de conversão já vem com o token; só falta o endereço do servidor.
  const caminho = fonte.TranscodingUrl.includes('api_key=')
    ? fonte.TranscodingUrl
    : `${fonte.TranscodingUrl}${fonte.TranscodingUrl.includes('?') ? '&' : '?'}api_key=${s.token}`;
  return {
    uri: `${s.url}${caminho}`,
    hls: true,
    legendas,
    playSessionId: r.PlaySessionId,
    mediaSourceId: fonte.Id,
    metodo: 'Transcode',
    altura,
  };
}

/** Legendas em texto que o servidor entrega como arquivo (com o token no link). */
function legendasDe(s: ServidorJellyfin, streams: StreamDeMidia[]): LegendaJellyfin[] {
  return streams
    .filter((m) => m.Type === 'Subtitle' && m.DeliveryMethod === 'External' && m.DeliveryUrl)
    .map((m) => {
      const caminho = m.DeliveryUrl!;
      const completo = /^https?:\/\//i.test(caminho) ? caminho : `${s.url}${caminho}`;
      const url = completo.includes('api_key=') ? completo : `${completo}${completo.includes('?') ? '&' : '?'}api_key=${s.token}`;
      return {
        indice: m.Index,
        url,
        idioma: m.Language,
        rotulo: m.DisplayTitle || m.Title || m.Language || `Legenda ${m.Index}`,
        padrao: !!m.IsDefault,
        forcada: !!m.IsForced,
      };
    });
}

type Evento = 'inicio' | 'progresso' | 'fim';

/** Conta ao servidor onde a pessoa está, para o "Continuar" funcionar em qualquer aparelho. */
export function informarReproducao(
  s: ServidorJellyfin,
  deviceId: string,
  evento: Evento,
  r: Reproducao,
  itemId: string,
  posicaoS: number,
  pausado = false,
) {
  const caminho = evento === 'inicio' ? '/Sessions/Playing' : evento === 'progresso' ? '/Sessions/Playing/Progress' : '/Sessions/Playing/Stopped';
  return api(s, deviceId)(caminho, undefined, 'POST', {
    ItemId: itemId,
    MediaSourceId: r.mediaSourceId,
    PlaySessionId: r.playSessionId,
    PositionTicks: segundosParaTicks(posicaoS),
    IsPaused: pausado,
    PlayMethod: r.metodo,
    CanSeek: true,
  }).catch(() => {});
}

/** "T1E3" ou "E3" para episódios. */
export function rotuloEpisodio(i: ItemJellyfin) {
  if (i.Type !== 'Episode') return '';
  if (i.ParentIndexNumber != null && i.IndexNumber != null) return `T${i.ParentIndexNumber}E${i.IndexNumber}`;
  if (i.IndexNumber != null) return `E${i.IndexNumber}`;
  return '';
}

export function progressoDe(i: ItemJellyfin) {
  const total = ticksParaSegundos(i.RunTimeTicks);
  const pos = ticksParaSegundos(i.UserData?.PlaybackPositionTicks);
  return total > 0 ? Math.min(1, pos / total) : 0;
}

/** Capa da série (para episódios) ou do próprio item. */
export function capaDaSerie(s: ServidorJellyfin, i: ItemJellyfin, largura = 300) {
  if (i.Type === 'Episode' && i.SeriesId && i.SeriesPrimaryImageTag) {
    return urlImagem(s, i.SeriesId, 'Primary', { largura, tag: i.SeriesPrimaryImageTag });
  }
  return poster(s, i, largura);
}

/** Logo (título desenhado) do item, se o servidor tiver. */
export function logo(s: ServidorJellyfin, i: ItemJellyfin, largura = 600) {
  return i.ImageTags?.Logo ? urlImagem(s, i.Id, 'Logo', { largura, tag: i.ImageTags.Logo }) : undefined;
}

/** Só a imagem de fundo de verdade (do item ou da série), sem cair no pôster. */
export function fundo(s: ServidorJellyfin, i: ItemJellyfin, largura = 1280) {
  if (i.BackdropImageTags?.length) return urlImagem(s, i.Id, 'Backdrop', { largura, tag: i.BackdropImageTags[0] });
  if (i.ParentBackdropItemId && i.ParentBackdropImageTags?.length)
    return urlImagem(s, i.ParentBackdropItemId, 'Backdrop', { largura, tag: i.ParentBackdropImageTags[0] });
  return undefined;
}

/** Imagem larga da série (fundo), não a cena do episódio. */
export function fundoDaSerie(s: ServidorJellyfin, i: ItemJellyfin, largura = 640) {
  if (i.ParentBackdropItemId && i.ParentBackdropImageTags?.length) {
    return urlImagem(s, i.ParentBackdropItemId, 'Backdrop', { largura, tag: i.ParentBackdropImageTags[0] });
  }
  if (i.BackdropImageTags?.length) return urlImagem(s, i.Id, 'Backdrop', { largura, tag: i.BackdropImageTags[0] });
  return imagemLarga(s, i, largura);
}

/** Um filme ou episódio em andamento no formato de "Continuar" (agrupado pela série). */
export function paraContinuar(s: ServidorJellyfin, i: ItemJellyfin, posicao: number, duracao: number) {
  const episodio = i.Type === 'Episode' && !!i.SeriesId;
  return {
    fonte: 'jellyfin' as const,
    fonteId: s.id,
    metaId: episodio ? i.SeriesId! : i.Id,
    tipo: episodio ? ('serie' as const) : ('filme' as const),
    nome: episodio ? i.SeriesName || i.Name : i.Name,
    poster: capaDaSerie(s, i),
    fundo: fundoDaSerie(s, i),
    videoId: i.Id,
    rotulo: rotuloEpisodio(i) || undefined,
    tituloVideo: episodio ? i.Name : undefined,
    posicao,
    duracao,
  };
}
