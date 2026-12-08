// Gera os pacotes do desktop (AppImage, deb, pacman, instalador do Windows) com o electron-builder.
// Uso: node empacotar.mjs --linux | --windows   (o app web já precisa estar em web/)
//
// O electron-builder descobre o projeto perguntando ao npm (`npm prefix`, `npm list`), e o npm
// esconde na saída trechos que parecem tokens, como o UUID de um disco montado (/mnt/<uuid>/...).
// Aí o caminho volta como /mnt/***/... e o build falha. Por isso o empacotamento roda numa cópia
// em uma pasta temporária, e só os pacotes prontos voltam para dist/.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ARQUIVOS = ['package.json', 'main.mjs', 'preload.cjs', 'recursos', 'web'];
const PACOTES = /\.(AppImage|deb|pacman|exe)$/;

if (!fs.existsSync(path.join(AQUI, 'web', 'index.html'))) {
  console.error('Falta o app web em web/. Rode antes: npm run web');
  process.exit(1);
}

const copia = fs.mkdtempSync(path.join(os.tmpdir(), 'telinha-pacote-'));
try {
  for (const nome of ARQUIVOS) fs.cpSync(path.join(AQUI, nome), path.join(copia, nome), { recursive: true });

  const require = createRequire(import.meta.url);
  const cli = path.join(path.dirname(require.resolve('electron-builder/package.json')), 'cli.js');
  const r = spawnSync(process.execPath, [cli, '--projectDir', copia, ...process.argv.slice(2)], {
    cwd: copia,
    stdio: 'inherit',
  });
  if (r.status !== 0) process.exit(r.status ?? 1);

  const destino = path.join(AQUI, 'dist');
  fs.mkdirSync(destino, { recursive: true });
  for (const nome of fs.readdirSync(path.join(copia, 'dist'))) {
    if (!PACOTES.test(nome)) continue;
    fs.copyFileSync(path.join(copia, 'dist', nome), path.join(destino, nome));
    console.log(`  → dist/${nome}`);
  }
} finally {
  fs.rmSync(copia, { recursive: true, force: true });
}
