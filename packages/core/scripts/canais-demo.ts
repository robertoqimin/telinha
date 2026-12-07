// Escolhe os canais da demo: node scripts/canais-demo.ts
// Testa de verdade cada canal da lista padrão (playlist + um pedaço de vídeo) e cruza com o guia EPG.
// Rode no dia da apresentação, 1 hora antes, de preferência na mesma rede da demo.
import { gunzipSync } from 'node:zlib';
import { type CanalM3U, parseM3U } from '../src/sources/m3u.ts';
import { agoraEProximo, idEpgPara, idsDeCanaisXmltv, indexarCanaisEpg, parseXmltv } from '../src/sources/xmltv.ts';

const LISTA = 'https://iptv-org.github.io/iptv/countries/br.m3u';
const EPG = 'https://epgshare01.online/epgshare01/epg_ripper_BR2.xml.gz';
const TIMEOUT_MS = 8000;
const CONCORRENCIA = 8;

type Resultado = { canal: CanalM3U; ok: boolean; ms: number; motivo?: string; agora?: string };

async function buscar(url: string, headers?: Record<string, string>) {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { headers, signal: controle.signal, redirect: 'follow' });
  } finally {
    clearTimeout(timer);
  }
}

/** Primeira linha que não é comentário (variante ou segmento), resolvida contra a URL base. */
function primeiraUri(texto: string, base: string) {
  const linha = texto.split(/\r?\n/).map((l) => l.trim()).find((l) => l && !l.startsWith('#'));
  return linha ? new URL(linha, base).toString() : undefined;
}

/** Baixa a playlist, desce até a variante e baixa o começo de um segmento de vídeo. */
async function testar(canal: CanalM3U): Promise<Omit<Resultado, 'canal' | 'agora'>> {
  const inicio = Date.now();
  try {
    let url = canal.url;
    for (let nivel = 0; nivel < 3; nivel++) {
      const resp = await buscar(url, canal.headers);
      if (!resp.ok) return { ok: false, ms: Date.now() - inicio, motivo: `HTTP ${resp.status}` };
      const texto = await resp.text();
      if (!texto.trimStart().startsWith('#EXTM3U')) return { ok: false, ms: Date.now() - inicio, motivo: 'não é HLS' };
      const proxima = primeiraUri(texto, resp.url || url);
      if (!proxima) return { ok: false, ms: Date.now() - inicio, motivo: 'playlist vazia' };
      if (texto.includes('#EXT-X-STREAM-INF')) {
        url = proxima;
        continue;
      }
      // Playlist de mídia: o segmento precisa responder.
      const seg = await buscar(proxima, canal.headers);
      const ok = seg.ok;
      await seg.body?.cancel().catch(() => {});
      return { ok, ms: Date.now() - inicio, motivo: ok ? undefined : `segmento HTTP ${seg.status}` };
    }
    return { ok: false, ms: Date.now() - inicio, motivo: 'variantes demais' };
  } catch (e) {
    return { ok: false, ms: Date.now() - inicio, motivo: (e as Error).name === 'AbortError' ? 'demorou demais' : 'sem resposta' };
  }
}

const lista = parseM3U(await (await buscar(LISTA)).text(), { somenteHls: true });
console.log(`Lista padrão: ${lista.canais.length} canais HLS. Testando…`);

let guia: ReturnType<typeof parseXmltv> = { programas: {} };
let indice = new Map<string, string>();
let disponiveis = new Set<string>();
try {
  const xml = gunzipSync(Buffer.from(await (await buscar(EPG)).arrayBuffer())).toString('utf8');
  disponiveis = idsDeCanaisXmltv(xml);
  indice = indexarCanaisEpg(disponiveis);
  guia = parseXmltv(xml, { horas: 6 });
} catch {
  console.log('(não consegui baixar o guia EPG; seguindo sem "Agora passando")');
}

const resultados: Resultado[] = [];
let proximo = 0;
await Promise.all(
  Array.from({ length: CONCORRENCIA }, async () => {
    while (proximo < lista.canais.length) {
      const canal = lista.canais[proximo++];
      const r = await testar(canal);
      const idEpg = idEpgPara(canal.epgId, indice, disponiveis);
      const agora = idEpg ? agoraEProximo(guia.programas[idEpg]).atual?.titulo : undefined;
      resultados.push({ canal, ...r, agora });
    }
  }),
);

const noAr = resultados.filter((r) => r.ok).sort((a, b) => Number(!!b.agora) - Number(!!a.agora) || a.ms - b.ms);
const comGuia = noAr.filter((r) => r.agora);
console.log(`\nNo ar: ${noAr.length} de ${resultados.length} · com "Agora passando": ${comGuia.length}\n`);

console.log('Melhores para a demo (no ar, com programação, mais rápidos primeiro):');
for (const r of comGuia.slice(0, 15)) {
  console.log(`  ${r.canal.nome.padEnd(32)} ${String(r.ms).padStart(5)} ms  ${r.canal.categorias.join(', ').padEnd(22)}  Agora: ${r.agora}`);
}
console.log('\nOutros no ar, sem programação (mais rápidos):');
for (const r of noAr.filter((x) => !x.agora).slice(0, 10)) {
  console.log(`  ${r.canal.nome.padEnd(32)} ${String(r.ms).padStart(5)} ms  ${r.canal.categorias.join(', ')}`);
}
const motivos = new Map<string, number>();
for (const r of resultados.filter((x) => !x.ok)) motivos.set(r.motivo ?? '?', (motivos.get(r.motivo ?? '?') ?? 0) + 1);
console.log('\nFora do ar, por motivo:', Object.fromEntries(motivos));
