// Parser de listas M3U/M3U8 (formato #EXTM3U usado por listas IPTV).
// Sem dependências de React Native, para poder ser testado com Node puro.

export type CanalM3U = {
  nome: string;
  url: string;
  logo?: string;
  grupo: string;
  categorias: string[];
  epgId?: string;
  headers?: Record<string, string>;
};

export type ResultadoM3U = {
  canais: CanalM3U[];
  epgUrl?: string;
  ignorados: number;
};

export type OpcoesM3U = {
  /** Mantém só streams HLS (.m3u8). Usado na lista padrão por compatibilidade com iPhone. */
  somenteHls?: boolean;
};

const ATRIBUTO = /([\w-]+)="([^"]*)"/g;

// Categorias do iptv-org vêm em inglês.
const CATEGORIAS_PT: Record<string, string> = {
  animation: 'Animação',
  auto: 'Automóveis',
  business: 'Negócios',
  classic: 'Clássicos',
  comedy: 'Comédia',
  cooking: 'Culinária',
  culture: 'Cultura',
  documentary: 'Documentários',
  education: 'Educação',
  entertainment: 'Entretenimento',
  family: 'Família',
  general: 'Geral',
  kids: 'Infantil',
  legislative: 'Legislativo',
  lifestyle: 'Estilo de vida',
  movies: 'Filmes',
  music: 'Música',
  news: 'Notícias',
  outdoor: 'Ar livre',
  relax: 'Relaxar',
  religious: 'Religioso',
  science: 'Ciência',
  series: 'Séries',
  shop: 'Compras',
  sports: 'Esportes',
  travel: 'Viagem',
  weather: 'Tempo',
  undefined: 'Outros',
};

export const GRUPO_PADRAO = 'Outros';

export function traduzirCategoria(c: string): string {
  const limpo = c.trim();
  if (!limpo) return GRUPO_PADRAO;
  return CATEGORIAS_PT[limpo.toLowerCase()] ?? limpo;
}

function lerAtributos(texto: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const m of texto.matchAll(ATRIBUTO)) attrs[m[1].toLowerCase()] = m[2];
  return attrs;
}

/** Remove marcações do iptv-org como "(720p)", "[Not 24/7]" e "[Geo-blocked]". */
export function limparNome(nome: string): string {
  return nome
    .replace(/\(\d{3,4}[pi]\)/gi, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function ehHls(url: string): boolean {
  return /\.m3u8(\?|$)/i.test(url);
}

/**
 * Separa o nome, que começa na primeira vírgula fora de aspas.
 * Ex.: #EXTINF:-1 a="x,y",Nome, com vírgula → nome "Nome, com vírgula"
 */
function separarNome(linha: string): { meta: string; nome: string } {
  let dentroAspas = false;
  for (let i = 0; i < linha.length; i++) {
    const ch = linha[i];
    if (ch === '"') dentroAspas = !dentroAspas;
    else if (ch === ',' && !dentroAspas) {
      return { meta: linha.slice(0, i), nome: linha.slice(i + 1).trim() };
    }
  }
  return { meta: linha, nome: '' };
}

export function pareceM3U(texto: string): boolean {
  const inicio = texto.trimStart().slice(0, 2000);
  return inicio.startsWith('#EXTM3U') || inicio.includes('#EXTINF');
}

export function parseM3U(texto: string, opcoes: OpcoesM3U = {}): ResultadoM3U {
  const linhas = texto.split(/\r?\n/);
  const canais: CanalM3U[] = [];
  let ignorados = 0;
  let epgUrl: string | undefined;

  let atual: Partial<CanalM3U> | null = null;
  let headers: Record<string, string> = {};

  for (const bruta of linhas) {
    const linha = bruta.trim();
    if (!linha) continue;

    if (linha.startsWith('#EXTM3U')) {
      const attrs = lerAtributos(linha);
      epgUrl = attrs['x-tvg-url'] ?? attrs['url-tvg'];
      continue;
    }

    if (linha.startsWith('#EXTINF')) {
      const { meta, nome } = separarNome(linha);
      const attrs = lerAtributos(meta);
      const categorias = (attrs['group-title'] ?? '')
        .split(';')
        .map(traduzirCategoria)
        .filter((c, i, arr) => arr.indexOf(c) === i);
      const nomeFinal = limparNome(nome || attrs['tvg-name'] || '');
      atual = {
        nome: nomeFinal || 'Sem nome',
        logo: attrs['tvg-logo'] || undefined,
        epgId: attrs['tvg-id'] || undefined,
        categorias: categorias.length ? categorias : [GRUPO_PADRAO],
        grupo: categorias[0] ?? GRUPO_PADRAO,
      };
      headers = {};
      continue;
    }

    if (linha.startsWith('#EXTVLCOPT:')) {
      const [chave, ...resto] = linha.slice('#EXTVLCOPT:'.length).split('=');
      const valor = resto.join('=');
      if (chave === 'http-referrer') headers.Referer = valor;
      if (chave === 'http-user-agent') headers['User-Agent'] = valor;
      continue;
    }

    if (linha.startsWith('#EXTGRP:') && atual) {
      const g = traduzirCategoria(linha.slice('#EXTGRP:'.length));
      atual.grupo = g;
      atual.categorias = [g];
      continue;
    }

    if (linha.startsWith('#')) continue;

    // Linha de URL
    if (!atual) {
      ignorados++;
      continue;
    }
    const url = linha;
    const valida = /^(https?|rtmp|rtsp):\/\//i.test(url);
    if (!valida || (opcoes.somenteHls && !ehHls(url))) {
      ignorados++;
    } else {
      canais.push({
        ...(atual as Omit<CanalM3U, 'url'>),
        url,
        headers: Object.keys(headers).length ? headers : undefined,
      });
    }
    atual = null;
    headers = {};
  }

  return { canais, epgUrl, ignorados };
}

/** Hash curto e estável (djb2) para gerar ids de canais a partir da URL. */
export function hashTexto(texto: string): string {
  let h = 5381;
  for (let i = 0; i < texto.length; i++) h = ((h << 5) + h + texto.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
