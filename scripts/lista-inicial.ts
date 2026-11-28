// Gera a cópia da lista padrão que vai dentro do app: npm run lista-inicial
// Na primeira abertura o app mostra esses canais na hora (sem esperar a internet)
// e baixa a versão atual em segundo plano. Rode antes de gerar o APK.
//
// Também guarda quais canais responderam, para os quebrados já começarem escondidos.
// O teste é o mesmo do app (src/sources/healthcheck.ts): a playlist precisa responder com #EXTM3U.
import { writeFileSync } from 'node:fs';
import { hashTexto, parseM3U } from '../src/sources/m3u.ts';

const ID = 'iptv-org-br';
const URL_LISTA = 'https://iptv-org.github.io/iptv/countries/br.m3u';
const SAIDA = new URL('../src/sources/listaInicial.json', import.meta.url);
const TIMEOUT_MS = 5000;
const CONCORRENCIA = 16;

async function verificar(url: string, headers?: Record<string, string>) {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), TIMEOUT_MS);
  try {
    const resp = await fetch(url, { headers, signal: controle.signal });
    if (!resp.ok) return false;
    const corpo = await resp.text();
    return corpo.trimStart().startsWith('#EXTM3U');
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    controle.abort();
  }
}

const texto = await (await fetch(URL_LISTA)).text();
const { canais: brutos, epgUrl } = parseM3U(texto, { somenteHls: true });

// Mesmos ids que o app gera em src/sources/baixarLista.ts (canaisDoTexto).
const vistos = new Set<string>();
const canais = [];
for (const c of brutos) {
  const id = `${ID}:${hashTexto(c.url)}`;
  if (vistos.has(id)) continue;
  vistos.add(id);
  canais.push({ ...c, id, playlistId: ID, status: 'desconhecido' });
}

console.log(`${canais.length} canais. Testando…`);
const status: Record<string, 'no-ar' | 'fora-do-ar'> = {};
let proximo = 0;
await Promise.all(
  Array.from({ length: CONCORRENCIA }, async () => {
    while (proximo < canais.length) {
      const c = canais[proximo++];
      status[c.id] = (await verificar(c.url, c.headers)) ? 'no-ar' : 'fora-do-ar';
    }
  }),
);

const noAr = Object.values(status).filter((s) => s === 'no-ar').length;
writeFileSync(SAIDA, JSON.stringify({ geradaEm: Date.now(), url: URL_LISTA, epgUrl, canais, status }));
console.log(`${noAr} no ar, ${canais.length - noAr} fora do ar. Salvo em src/sources/listaInicial.json`);
