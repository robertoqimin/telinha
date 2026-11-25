// Teste do leitor de XMLTV: node scripts/testar-xmltv.ts [guia.xml] [lista.m3u]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseM3U } from '../src/sources/m3u.ts';
import {
  agoraEProximo,
  idEpgPara,
  idsDeCanaisXmltv,
  indexarCanaisEpg,
  lerDataXmltv,
  normalizarIdEpg,
  parseXmltv,
} from '../src/sources/xmltv.ts';

assert.equal(lerDataXmltv('20261124180000 -0300'), Date.UTC(2026, 10, 24, 21, 0, 0));
assert.equal(lerDataXmltv('20261124180000 +0100'), Date.UTC(2026, 10, 24, 17, 0, 0));
assert.equal(normalizarIdEpg('Band.News.br'), 'bandnews');
assert.equal(normalizarIdEpg('BandNews.br@SD'), 'bandnews');
assert.equal(normalizarIdEpg('São.Paulo/SP..TV.Câmara.br'), 'tvcamara');

const xml = `<tv>
<channel id="Band.News.br"><display-name>BandNews</display-name></channel>
<channel id="Globo.br"><display-name>Globo</display-name></channel>
<programme start="20261125200000 -0300" stop="20261125210000 -0300" channel="Band.News.br"><title lang="pt">Jornal &amp; Notícias</title></programme>
<programme start="20261125210000 -0300" stop="20261125220000 -0300" channel="Band.News.br"><title>Debate</title></programme>
<programme start="20261125200000 -0300" stop="20261125210000 -0300" channel="Globo.br"><title>Novela</title></programme>
</tv>`;
const ids = idsDeCanaisXmltv(xml);
const indice = indexarCanaisEpg(ids);
assert.equal(idEpgPara('BandNews.br@SD', indice, ids), 'Band.News.br');
assert.equal(idEpgPara('RedeGlobo.br@SD', indice, ids), 'Globo.br');
assert.equal(idEpgPara('Inexistente.br@SD', indice, ids), undefined);

const agora = Date.UTC(2026, 10, 25, 23, 30); // 20:30 em -03:00
const guia = parseXmltv(xml, { canais: new Set(['Band.News.br']), agora });
assert.deepEqual(Object.keys(guia.programas), ['Band.News.br']);
const { atual, proximo } = agoraEProximo(guia.programas['Band.News.br'], agora);
assert.equal(atual?.titulo, 'Jornal & Notícias');
assert.equal(proximo?.titulo, 'Debate');
console.log('exemplo: ok');

const [arquivoXml, arquivoM3u] = process.argv.slice(2);
if (arquivoXml && arquivoM3u) {
  const t0 = performance.now();
  const texto = readFileSync(arquivoXml, 'utf8');
  const disponiveis = idsDeCanaisXmltv(texto);
  const idx = indexarCanaisEpg(disponiveis);
  const canais = parseM3U(readFileSync(arquivoM3u, 'utf8'), { somenteHls: true }).canais;
  const mapa = new Map<string, string>();
  for (const c of canais) {
    const id = idEpgPara(c.epgId, idx, disponiveis);
    if (id) mapa.set(c.nome, id);
  }
  const real = parseXmltv(texto, { canais: new Set(mapa.values()) });
  const ms = (performance.now() - t0).toFixed(0);
  const comPrograma = [...mapa].filter(([, id]) => real.programas[id]?.length);
  const total = Object.values(real.programas).reduce((n, l) => n + l.length, 0);
  console.log(`${disponiveis.size} canais no guia; ${comPrograma.length} canais da lista com programação; ${total} programas guardados; ${ms} ms`);
  for (const [nome, id] of comPrograma.slice(0, 8)) {
    const { atual, proximo } = agoraEProximo(real.programas[id]);
    console.log(`  ${nome}: agora "${atual?.titulo ?? '—'}", depois "${proximo?.titulo ?? '—'}"`);
  }
}
