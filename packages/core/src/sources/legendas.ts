import { ErroAmigavel } from './erro';

/** Uma fala da legenda: de quando até quando (em segundos) e o texto. */
export type Cue = { inicio: number; fim: number; texto: string };

export class ErroLegenda extends ErroAmigavel {}

const TEMPO_LIMITE_MS = 20000;
const TAMANHO_MAXIMO = 5 * 1024 * 1024;

// Windows-1252 nos bytes 0x80–0x9F (o resto do Latin-1 coincide com o Unicode).
const CP1252: Record<number, number> = {
  0x80: 0x20ac, 0x82: 0x201a, 0x83: 0x0192, 0x84: 0x201e, 0x85: 0x2026, 0x86: 0x2020, 0x87: 0x2021,
  0x88: 0x02c6, 0x89: 0x2030, 0x8a: 0x0160, 0x8b: 0x2039, 0x8c: 0x0152, 0x8e: 0x017d, 0x91: 0x2018,
  0x92: 0x2019, 0x93: 0x201c, 0x94: 0x201d, 0x95: 0x2022, 0x96: 0x2013, 0x97: 0x2014, 0x98: 0x02dc,
  0x99: 0x2122, 0x9a: 0x0161, 0x9b: 0x203a, 0x9c: 0x0153, 0x9e: 0x017e, 0x9f: 0x0178,
};

/** UTF-8 estrito; devolve null se os bytes não forem UTF-8 válido. */
function utf8(b: Uint8Array): string | null {
  let s = '';
  let i = b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf ? 3 : 0;
  const partes: string[] = [];
  while (i < b.length) {
    const c = b[i];
    let cp: number;
    let n: number;
    if (c < 0x80) {
      cp = c;
      n = 0;
    } else if (c >= 0xc2 && c < 0xe0) {
      cp = c & 0x1f;
      n = 1;
    } else if (c >= 0xe0 && c < 0xf0) {
      cp = c & 0x0f;
      n = 2;
    } else if (c >= 0xf0 && c < 0xf5) {
      cp = c & 0x07;
      n = 3;
    } else return null;
    for (let k = 1; k <= n; k++) {
      const x = b[i + k];
      if (x === undefined || (x & 0xc0) !== 0x80) return null;
      cp = (cp << 6) | (x & 0x3f);
    }
    i += n + 1;
    s += String.fromCodePoint(cp);
    if (s.length > 4096) {
      partes.push(s);
      s = '';
    }
  }
  partes.push(s);
  return partes.join('');
}

function cp1252(b: Uint8Array): string {
  const partes: string[] = [];
  for (let i = 0; i < b.length; i += 4096) {
    const pedaco = b.subarray(i, i + 4096);
    partes.push(String.fromCharCode(...Array.from(pedaco, (x) => CP1252[x] ?? x)));
  }
  return partes.join('');
}

/** Muitas legendas brasileiras vêm em Latin-1/Windows-1252: tenta UTF-8 e cai para ele. */
export function decodificar(bytes: Uint8Array) {
  // UTF-16 com BOM (raro, mas acontece em legendas antigas).
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    let s = '';
    for (let i = 2; i + 1 < bytes.length; i += 2) s += String.fromCharCode(bytes[i] | (bytes[i + 1] << 8));
    return s;
  }
  return utf8(bytes) ?? cp1252(bytes);
}

/** "00:01:02,345", "01:02.345" ou "1:02:03.4" → segundos. */
function tempo(t: string): number {
  const m = t.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?$/);
  if (!m) return NaN;
  const [, h, min, s, ms] = m;
  return Number(h ?? 0) * 3600 + Number(min) * 60 + Number(s) + (ms ? Number(ms.padEnd(3, '0')) / 1000 : 0);
}

/** Tira marcações (<i>, <font>, {\an8}) e entidades comuns. */
function limpar(texto: string) {
  return texto
    .replace(/\{\\[^}]*\}/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\\N/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n');
}

/** Lê SRT e WebVTT (o formato é detectado pelo conteúdo). */
export function lerLegenda(texto: string): Cue[] {
  const linhas = texto.replace(/\r\n?/g, '\n').split('\n');
  const cues: Cue[] = [];
  const seta = /^\s*([\d:.,]+)\s*-->\s*([\d:.,]+)/;
  for (let i = 0; i < linhas.length; i++) {
    const m = linhas[i].match(seta);
    if (!m) continue;
    const inicio = tempo(m[1]);
    const fim = tempo(m[2]);
    const corpo: string[] = [];
    let j = i + 1;
    while (j < linhas.length && linhas[j].trim() !== '' && !seta.test(linhas[j])) corpo.push(linhas[j++]);
    // No SRT o número da próxima fala fica colado no texto quando falta a linha em branco.
    if (j < linhas.length && seta.test(linhas[j]) && /^\d+$/.test(corpo[corpo.length - 1] ?? '')) corpo.pop();
    i = j - 1;
    const t = limpar(corpo.join('\n'));
    if (t && Number.isFinite(inicio) && Number.isFinite(fim) && fim > inicio) cues.push({ inicio, fim, texto: t });
  }
  cues.sort((a, b) => a.inicio - b.inicio);
  return cues;
}

function verificar(cues: Cue[]) {
  if (!cues.length) throw new ErroLegenda('Não achei falas nessa legenda. Use um arquivo .srt ou .vtt.');
  return cues;
}

/** Baixa uma legenda (SRT/VTT) de um link. */
export async function baixarLegenda(url: string, headers?: Record<string, string>): Promise<Cue[]> {
  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
  let resp: Response;
  try {
    resp = await fetch(url, { headers, signal: controle.signal });
  } catch {
    throw new ErroLegenda('Não consegui baixar a legenda.');
  } finally {
    clearTimeout(limite);
  }
  if (!resp.ok) throw new ErroLegenda(`A legenda não está disponível (${resp.status}).`);
  const bytes = new Uint8Array(await resp.arrayBuffer());
  if (bytes.length > TAMANHO_MAXIMO) throw new ErroLegenda('Essa legenda é grande demais.');
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) throw new ErroLegenda('Essa legenda veio compactada (.zip) e não dá para abrir aqui.');
  return verificar(lerLegenda(decodificar(bytes)));
}

/** Lê uma legenda a partir dos bytes de um arquivo do celular. */
export function legendaDosBytes(bytes: Uint8Array): Cue[] {
  if (bytes.length > TAMANHO_MAXIMO) throw new ErroLegenda('Essa legenda é grande demais.');
  return verificar(lerLegenda(decodificar(bytes)));
}

/** A fala que deve aparecer agora (busca binária; as falas vêm ordenadas). */
export function falaEm(cues: Cue[], t: number): Cue | undefined {
  let lo = 0;
  let hi = cues.length - 1;
  let achou = -1;
  while (lo <= hi) {
    const meio = (lo + hi) >> 1;
    if (cues[meio].inicio <= t) {
      achou = meio;
      lo = meio + 1;
    } else hi = meio - 1;
  }
  // Falas podem se sobrepor: olha algumas para trás.
  for (let k = achou; k >= 0 && k > achou - 5; k--) if (cues[k].fim > t) return cues[k];
  return undefined;
}

const IDIOMAS: Record<string, string> = {
  pt: 'Português',
  en: 'Inglês',
  es: 'Espanhol',
  fr: 'Francês',
  it: 'Italiano',
  de: 'Alemão',
  ja: 'Japonês',
  ko: 'Coreano',
  zh: 'Chinês',
  ru: 'Russo',
  ar: 'Árabe',
  nl: 'Holandês',
  pl: 'Polonês',
  tr: 'Turco',
};

const TRES_PARA_DOIS: Record<string, string> = {
  por: 'pt', pob: 'pt', eng: 'en', spa: 'es', fre: 'fr', fra: 'fr', ita: 'it', ger: 'de', deu: 'de',
  jpn: 'ja', kor: 'ko', chi: 'zh', zho: 'zh', rus: 'ru', ara: 'ar', dut: 'nl', nld: 'nl', pol: 'pl', tur: 'tr',
};

/** "pob", "pt-BR", "por" → "pt". */
export function normalizarIdioma(codigo?: string) {
  if (!codigo) return undefined;
  const c = codigo.toLowerCase().split(/[-_]/)[0];
  return TRES_PARA_DOIS[c] ?? c;
}

export function nomeDoIdioma(codigo?: string) {
  const original = codigo?.toLowerCase() ?? '';
  const c = normalizarIdioma(codigo);
  if (!c) return 'Legenda';
  const nome = IDIOMAS[c];
  if (!nome) return codigo!;
  if (c === 'pt' && (original === 'pob' || original.endsWith('br'))) return 'Português (Brasil)';
  if (c === 'pt' && original.endsWith('pt')) return 'Português (Portugal)';
  return nome;
}
