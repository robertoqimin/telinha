// Testes do backup e dos arquivos de canais: npm run test:backup
// Roda a lógica de verdade (src/backup.ts e src/store/arquivoCanais.ts) com o armazenamento simulado em memória.
import assert from 'node:assert/strict';
import { mem } from './simulador/async-storage.mjs';
import { discos } from './simulador/file-system.mjs';
const arq = await import('../src/store/arquivoCanais.ts');
const b = await import('../src/backup.ts');
const J = JSON.stringify;

// --- Arquivos de canais e migração ---
{
  // 1) Migração: canais antigos no AsyncStorage vão para arquivo e a chave some
  mem.set('canais:v1:padrao', J([{ id: 'c1' }, { id: 'c2' }]));
  assert.deepEqual(await arq.lerCanais('padrao'), [{ id: 'c1' }, { id: 'c2' }]);
  assert.ok(!mem.has('canais:v1:padrao'), 'chave antiga apagada');
  assert.deepEqual(await arq.lerCanais('padrao'), [{ id: 'c1' }, { id: 'c2' }], 'segunda leitura vem do arquivo');
  // 2) Lista grande (10 mil canais, ~3 MB) grava e lê
  const grande = Array.from({ length: 10000 }, (_, i) => ({
    id: `g${i}`,
    nome: `Canal ${i}`,
    url: `https://exemplo.com/${i}.m3u8`,
    categorias: ['Geral'],
    grupo: 'Geral',
    playlistId: 'grande',
    status: 'desconhecido',
  }));
  await arq.gravarCanais('grande', grande);
  assert.equal((await arq.lerCanais('grande')).length, 10000);
  console.log('tamanho da lista grande:', (J(grande).length / 1024 / 1024).toFixed(1), 'MB');
  // 3) Arquivo estragado devolve null (sem derrubar)
  await arq.gravarCanais('ruim', []);
  [...discos.keys()].filter((k) => k.includes('ruim')).forEach((k) => discos.set(k, '{quebrado'));
  assert.equal(await arq.lerCanais('ruim'), null);
  // 4) Id com caracteres estranhos vira nome de arquivo seguro
  await arq.gravarCanais('lista/../x y', [{ id: 'z' }]);
  assert.ok(
    [...discos.keys()].every((k) => !k.includes('/../')),
    'sem sair da pasta',
  );
  assert.deepEqual(await arq.lerCanais('lista/../x y'), [{ id: 'z' }]);
  await arq.apagarCanais('ruim');
  console.log('arquivos e migração: ok');

  // 5) Backup com canais em arquivo
  mem.clear();
  discos.clear();
  mem.set('playlists:v1', J([{ id: 'padrao' }, { id: 'pt' }]));
  await arq.gravarCanais('padrao', [{ id: 'c1' }]);
  await arq.gravarCanais('pt', [{ id: 'p1' }]);
  const backup = await b.montarBackup();
  assert.deepEqual(backup.dados['canais:v1:pt'], [{ id: 'p1' }]);
  assert.equal(b.resumir(backup).canais, 2);
  // outro celular: substituir
  mem.clear();
  discos.clear();
  mem.set('playlists:v1', J([{ id: 'eua' }]));
  await arq.gravarCanais('eua', [{ id: 'u1' }]);
  await b.restaurarBackup(b.lerBackup(J(backup)), 'substituir');
  assert.equal(await arq.lerCanais('eua'), null, 'lista fora do backup some');
  assert.deepEqual(await arq.lerCanais('pt'), [{ id: 'p1' }]);
  // juntar num celular que já tem 'padrao' com outros canais
  mem.clear();
  discos.clear();
  mem.set('playlists:v1', J([{ id: 'padrao' }]));
  await arq.gravarCanais('padrao', [{ id: 'local' }]);
  await b.restaurarBackup(b.lerBackup(J(backup)), 'juntar');
  assert.deepEqual(await arq.lerCanais('padrao'), [{ id: 'local' }], 'lista existente não muda');
  assert.deepEqual(await arq.lerCanais('pt'), [{ id: 'p1' }], 'lista nova entra');
  console.log('backup com arquivos: ok');
}

// --- Juntar e substituir ---
{
  mem.clear();
  discos.clear();
  // Celular A
  mem.set(
    'playlists:v1',
    J([
      { id: 'padrao', nome: 'Brasil' },
      { id: 'pt', nome: 'Portugal' },
    ]),
  );
  await arq.gravarCanais('padrao', [{ id: 'c1' }, { id: 'c2' }]);
  await arq.gravarCanais('pt', [{ id: 'p1' }]);
  mem.set('favoritos:v1', J(['c1']));
  mem.set('historico:v1', J([{ refId: 'c1', tipo: 'canal', assistidoEm: 100 }]));
  mem.set('fontes:jellyfin:v1', J([{ id: 'jf1', nome: 'Casa', token: 'SEGREDO' }]));
  mem.set('tema:v1', J('escuro'));
  mem.set('status:mostrarForaDoAr:v1', 'true');
  mem.set('status:v1', J({ c1: { s: 'no-ar' } }));
  const backup = await b.montarBackup();
  assert.equal(backup.dados['fontes:jellyfin:v1'][0].token, '', 'token não pode ir no backup');
  assert.ok(!('status:v1' in backup.dados), 'status não entra');
  assert.equal(backup.dados['status:mostrarForaDoAr:v1'], true);
  const texto = J(backup);
  assert.deepEqual(b.resumir(b.lerBackup(texto)), {
    criadoEm: backup.criadoEm,
    listas: 2,
    canais: 3,
    favoritos: 1,
    servidores: 1,
    addons: 0,
  });
  assert.throws(() => b.lerBackup('{"app":"outro"}'), /não é um backup/);
  assert.throws(() => b.lerBackup('lixo'), /não é um backup/);
  assert.throws(() => b.lerBackup(J({ ...backup, versao: 99 })), /mais nova/);
  console.log('exportar e ler: ok');

  // Celular B (diferente) + JUNTAR
  mem.clear();
  discos.clear();
  mem.set(
    'playlists:v1',
    J([
      { id: 'padrao', nome: 'Brasil (B)' },
      { id: 'eua', nome: 'EUA' },
    ]),
  );
  await arq.gravarCanais('padrao', [{ id: 'c1' }]);
  await arq.gravarCanais('eua', [{ id: 'u1' }]);
  mem.set('favoritos:v1', J(['u1']));
  mem.set('historico:v1', J([{ refId: 'c1', tipo: 'canal', assistidoEm: 300 }]));
  mem.set('fontes:jellyfin:v1', J([{ id: 'jf1', nome: 'Casa B', token: 'TOKEN_B' }]));
  mem.set('tema:v1', J('claro'));
  await b.restaurarBackup(b.lerBackup(texto), 'juntar');
  const P = (k) => JSON.parse(mem.get(k));
  assert.deepEqual(
    P('playlists:v1').map((p) => p.nome),
    ['Brasil (B)', 'EUA', 'Portugal'],
  );
  assert.deepEqual(await arq.lerCanais('padrao'), [{ id: 'c1' }], 'canais de lista que já existe não mudam');
  assert.deepEqual(await arq.lerCanais('pt'), [{ id: 'p1' }], 'canais da lista nova entram');
  assert.deepEqual(P('favoritos:v1').sort(), ['c1', 'u1']);
  assert.equal(P('historico:v1')[0].assistidoEm, 300, 'fica o mais recente');
  assert.equal(P('fontes:jellyfin:v1')[0].token, 'TOKEN_B', 'login deste celular continua');
  assert.equal(P('tema:v1'), 'claro', 'preferência deste celular continua');
  assert.equal(mem.get('status:mostrarForaDoAr:v1'), 'true', 'preferência que faltava entra');
  console.log('juntar: ok');

  // SUBSTITUIR
  await b.restaurarBackup(b.lerBackup(texto), 'substituir');
  assert.deepEqual(
    P('playlists:v1').map((p) => p.id),
    ['padrao', 'pt'],
  );
  assert.equal(await arq.lerCanais('eua'), null, 'lista que não está no backup some');
  assert.deepEqual(await arq.lerCanais('padrao'), [{ id: 'c1' }, { id: 'c2' }]);
  assert.deepEqual(P('favoritos:v1'), ['c1']);
  assert.equal(P('tema:v1'), 'escuro');
  assert.equal(P('fontes:jellyfin:v1')[0].token, 'TOKEN_B', 'servidor já logado aqui continua logado');
  console.log('substituir: ok');
}
