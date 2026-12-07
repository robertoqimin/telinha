// Teste rápido do parser: node scripts/testar-m3u.ts [arquivo.m3u]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { limparNome, parseM3U, pareceM3U } from '../src/sources/m3u.ts';

const exemplo = `#EXTM3U x-tvg-url="https://exemplo.com/guia.xml"
#EXTINF:-1 tvg-id="Canal.br@SD" tvg-logo="https://x/logo.png" group-title="News;General",Canal, Teste (720p) [Not 24/7]
#EXTVLCOPT:http-referrer=https://site.com/
#EXTVLCOPT:http-user-agent=Mozilla/5.0
https://cdn.exemplo.com/canal/index.m3u8?token=1
#EXTINF:-1 group-title="Undefined",Rádio TS
http://1.2.3.4:8000/stream.ts
#EXTINF:-1,Sem grupo
https://cdn.exemplo.com/sem-grupo.m3u8
linha solta sem extinf
`;

assert.ok(pareceM3U(exemplo));
assert.ok(!pareceM3U('<html><body>404</body></html>'));
assert.equal(limparNome('Globo (1080p) [Geo-blocked]'), 'Globo');

const r = parseM3U(exemplo);
assert.equal(r.epgUrl, 'https://exemplo.com/guia.xml');
assert.equal(r.canais.length, 3);
assert.equal(r.ignorados, 1);
const [c1, c2, c3] = r.canais;
assert.equal(c1.nome, 'Canal, Teste');
assert.equal(c1.grupo, 'Notícias');
assert.deepEqual(c1.categorias, ['Notícias', 'Geral']);
assert.equal(c1.epgId, 'Canal.br@SD');
assert.deepEqual(c1.headers, { Referer: 'https://site.com/', 'User-Agent': 'Mozilla/5.0' });
assert.equal(c2.grupo, 'Outros');
assert.equal(c2.headers, undefined);
assert.equal(c3.grupo, 'Outros');

const hls = parseM3U(exemplo, { somenteHls: true });
assert.equal(hls.canais.length, 2);
assert.equal(hls.ignorados, 2);

console.log('exemplo: ok');

const arquivo = process.argv[2];
if (arquivo) {
  const texto = readFileSync(arquivo, 'utf8');
  const t0 = performance.now();
  const real = parseM3U(texto, { somenteHls: true });
  const ms = (performance.now() - t0).toFixed(1);
  const grupos = new Map<string, number>();
  for (const c of real.canais) grupos.set(c.grupo, (grupos.get(c.grupo) ?? 0) + 1);
  console.log(`${arquivo}: ${real.canais.length} canais HLS, ${real.ignorados} ignorados, ${grupos.size} categorias, ${ms} ms`);
  console.log([...grupos].sort((a, b) => b[1] - a[1]).map(([g, n]) => `${g} ${n}`).join(' · '));
  console.log('exemplos:', real.canais.slice(0, 5).map((c) => c.nome).join(' | '));
}
