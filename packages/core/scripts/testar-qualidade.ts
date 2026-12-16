// Teste das funções de qualidade: node scripts/testar-qualidade.ts
import assert from 'node:assert/strict';
import { bitrateParaAltura, ordenarPeloLimite, resolucaoDoTexto, rotuloResolucao } from '../src/qualidade.ts';

assert.equal(rotuloResolucao(1920, 1080), '1080p');
assert.equal(rotuloResolucao(1920, 1088), '1080p');
assert.equal(rotuloResolucao(1280, 720), '720p');
assert.equal(rotuloResolucao(3840, 2160), '4K');
assert.equal(rotuloResolucao(1080, 1920), '1080p');
assert.equal(rotuloResolucao(960, 540), '540p');
assert.equal(rotuloResolucao(0, 0), undefined);

assert.equal(resolucaoDoTexto('Torrentio\n1080p'), 1080);
assert.equal(resolucaoDoTexto('Filme.2024.720p.WEB-DL.x264'), 720);
assert.equal(resolucaoDoTexto('4K HDR'), 2160);
assert.equal(resolucaoDoTexto('[UHD] Remux'), 2160);
assert.equal(resolucaoDoTexto('Full HD dublado'), 1080);
assert.equal(resolucaoDoTexto('HD'), 720);
assert.equal(resolucaoDoTexto('480p SD'), 480);
assert.equal(resolucaoDoTexto('1080i'), 1080);
assert.equal(resolucaoDoTexto('Servidor 1'), undefined);
assert.equal(resolucaoDoTexto('10800 kbps'), undefined);
assert.equal(resolucaoDoTexto('HDR10 sem resolução'), undefined);

assert.equal(bitrateParaAltura(480), 1_500_000);
assert.ok(bitrateParaAltura(720) < bitrateParaAltura(1080));

const links = ['4K', '1080p A', 'Sem info', '720p', '480p', '1080p B'];
const sem = ordenarPeloLimite(links, resolucaoDoTexto, null);
assert.deepEqual(sem.itens, links);
assert.equal(sem.recomendado, undefined);
const com = ordenarPeloLimite(links, resolucaoDoTexto, 720);
assert.deepEqual(com.itens, ['720p', '480p', 'Sem info', '4K', '1080p A', '1080p B']);
assert.equal(com.recomendado, '720p');
const nadaCabe = ordenarPeloLimite(['4K', '1080p'], resolucaoDoTexto, 360);
assert.equal(nadaCabe.recomendado, undefined);
assert.deepEqual(nadaCabe.itens, ['4K', '1080p']);

console.log('exemplo: ok');
