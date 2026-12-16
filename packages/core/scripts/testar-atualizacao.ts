// Teste do aviso de nova versão: node scripts/testar-atualizacao.ts
import assert from 'node:assert/strict';
import { ehMaisNova, lerRelease, linkParaBaixar } from '../src/atualizacao.ts';

assert.equal(ehMaisNova('0.5.0', '0.4.0'), true);
assert.equal(ehMaisNova('v0.5.0', '0.4.0'), true);
assert.equal(ehMaisNova('0.10.0', '0.9.0'), true);
assert.equal(ehMaisNova('1.0', '0.9.9'), true);
assert.equal(ehMaisNova('0.4.0', '0.4.0'), false);
assert.equal(ehMaisNova('0.4', '0.4.0'), false);
assert.equal(ehMaisNova('0.3.9', '0.4.0'), false);
assert.equal(ehMaisNova('0.5.0-beta', '0.4.0'), true);

const release = lerRelease({
  tag_name: 'v0.5.0',
  html_url: 'https://github.com/robertoqimin/telinha/releases/tag/v0.5.0',
  assets: [
    { name: 'Telinha-0.5.0-amd64.deb', browser_download_url: 'https://x/deb' },
    { name: 'Telinha-0.5.0-instalador.exe', browser_download_url: 'https://x/exe' },
    { name: 'Telinha-0.5.0-x86_64.AppImage', browser_download_url: 'https://x/appimage' },
    { name: 'telinha-0.5.0.apk', browser_download_url: 'https://x/apk' },
  ],
});
assert.ok(release);
assert.equal(release.versao, '0.5.0');
assert.equal(linkParaBaixar(release, 'android'), 'https://x/apk');
assert.equal(linkParaBaixar(release, 'windows'), 'https://x/exe');
assert.equal(linkParaBaixar(release, 'linux'), release.pagina);
assert.equal(linkParaBaixar({ ...release, arquivos: [] }, 'android'), release.pagina);

assert.equal(lerRelease({ tag_name: 'v0.6.0', html_url: 'https://x', prerelease: true }), undefined);
assert.equal(lerRelease({ tag_name: 'v0.6.0', html_url: 'https://x', draft: true }), undefined);
assert.equal(lerRelease({}), undefined);

console.log('exemplo: ok');
