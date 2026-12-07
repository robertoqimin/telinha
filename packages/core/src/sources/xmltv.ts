// Leitura de guias XMLTV e casamento com os tvg-id das listas.
// Sem dependências de React Native, para poder ser testado com Node puro.

export type Programa = { titulo: string; inicio: number; fim: number };

export type GuiaEpg = {
  /** Programas por id de canal do XMLTV, ordenados por início. */
  programas: Record<string, Programa[]>;
};

/**
 * Ids do iptv-org (sem o "@feed") que não casam sozinhos com os ids do guia.
 * Os demais casam pelo nome normalizado (ex.: "BandNews.br" ↔ "Band.News.br").
 */
export const MAPA_MANUAL: Record<string, string> = {
  'RedeGlobo.br': 'Globo.br',
  'TVGloboSaoPaulo.br': 'Globo.br',
  'SBTNacional.br': 'SBT.br',
  'Record.br': 'Record.TV.br',
  'RecordTVSaoPaulo.br': 'Record.TV.br',
  'PlutoTVRecordNews.us': 'Record.News.br',
  'TVAparecida.br': 'TV.Aparecida.(aberta).br',
};

/** "Band.News.br" → "bandnews"; "BandNews.br@SD" → "bandnews"; "São.Paulo/SP..Globo.br" → "globo". */
export function normalizarIdEpg(id: string): string {
  const semFeed = id.replace(/@.*$/, '');
  const semRegiao = semFeed.includes('..') ? semFeed.slice(semFeed.lastIndexOf('..') + 2) : semFeed;
  return semRegiao
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\.br$/, '')
    .replace(/[^a-z0-9]/g, '');
}

/** Monta um índice nome-normalizado → id do guia. */
export function indexarCanaisEpg(ids: Iterable<string>): Map<string, string> {
  const indice = new Map<string, string>();
  for (const id of ids) {
    const chave = normalizarIdEpg(id);
    // Prefere ids nacionais (sem prefixo regional).
    if (!indice.has(chave) || !id.includes('..')) indice.set(chave, id);
  }
  return indice;
}

/** Encontra o id do guia para um tvg-id da lista, ou undefined. */
export function idEpgPara(tvgId: string | undefined, indice: Map<string, string>, disponiveis: Set<string>): string | undefined {
  if (!tvgId) return undefined;
  const base = tvgId.replace(/@.*$/, '');
  const manual = MAPA_MANUAL[base];
  if (manual && disponiveis.has(manual)) return manual;
  return indice.get(normalizarIdEpg(tvgId));
}

/** "20261124180000 -0300" → timestamp em ms. */
export function lerDataXmltv(texto: string): number {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\s*([+-])?(\d{2})?(\d{2})?/.exec(texto.trim());
  if (!m) return NaN;
  const [, a, mes, d, h, min, s, sinal, oh, om] = m;
  const utc = Date.UTC(+a, +mes - 1, +d, +h, +min, +s);
  if (!sinal) return utc;
  const offset = (+oh * 60 + +om) * 60_000;
  return sinal === '+' ? utc - offset : utc + offset;
}

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decodificar(texto: string): string {
  return texto.replace(/&(#x?[0-9a-f]+|\w+);/gi, (inteiro, e: string) => {
    if (e[0] === '#') {
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : inteiro;
    }
    return ENTIDADES[e] ?? inteiro;
  });
}

export function idsDeCanaisXmltv(xml: string): Set<string> {
  const ids = new Set<string>();
  for (const m of xml.matchAll(/<channel\s+id="([^"]+)"/g)) ids.add(decodificar(m[1]));
  return ids;
}

const PROGRAMA = /<programme\s+([^>]*)>([\s\S]*?)<\/programme>/g;
const ATRIBUTO = /(\w+)="([^"]*)"/g;
const TITULO = /<title[^>]*>([\s\S]*?)<\/title>/;

/**
 * Lê os programas do XMLTV. Guarda só os canais pedidos e só a janela
 * [agora - 1 h, agora + horas], para o resultado caber no celular.
 */
export function parseXmltv(
  xml: string,
  opcoes: { canais?: Set<string>; agora?: number; horas?: number } = {},
): GuiaEpg {
  const agora = opcoes.agora ?? Date.now();
  const inicioJanela = agora - 60 * 60_000;
  const fimJanela = agora + (opcoes.horas ?? 24) * 60 * 60_000;
  const programas: Record<string, Programa[]> = {};

  for (const m of xml.matchAll(PROGRAMA)) {
    const attrs: Record<string, string> = {};
    for (const a of m[1].matchAll(ATRIBUTO)) attrs[a[1]] = a[2];
    const canal = attrs.channel ? decodificar(attrs.channel) : undefined;
    if (!canal || (opcoes.canais && !opcoes.canais.has(canal))) continue;
    const inicio = lerDataXmltv(attrs.start ?? '');
    const fim = lerDataXmltv(attrs.stop ?? '');
    if (!Number.isFinite(inicio) || !Number.isFinite(fim) || fim < inicioJanela || inicio > fimJanela) continue;
    const titulo = decodificar(TITULO.exec(m[2])?.[1]?.trim() ?? '');
    if (!titulo) continue;
    (programas[canal] ??= []).push({ titulo, inicio, fim });
  }
  for (const lista of Object.values(programas)) lista.sort((a, b) => a.inicio - b.inicio);
  return { programas };
}

/** Programa atual e o próximo de um canal. */
export function agoraEProximo(lista: Programa[] | undefined, agora = Date.now()): { atual?: Programa; proximo?: Programa } {
  if (!lista?.length) return {};
  const i = lista.findIndex((p) => p.inicio <= agora && agora < p.fim);
  if (i === -1) return { proximo: lista.find((p) => p.inicio > agora) };
  return { atual: lista[i], proximo: lista[i + 1] };
}
