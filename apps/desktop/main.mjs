// Telinha para computador (Linux, Windows, macOS): uma janela do Electron com a versão web do app.
//
// - Em desenvolvimento (npm run desktop:dev) carrega o servidor do Expo: electron . --url=http://localhost:8081
// - Empacotado, serve a pasta web/ (gerada por `expo export -p web`) pelo endereço app://telinha.
import { app, BrowserWindow, ipcMain, net, protocol, safeStorage, shell } from 'electron';
import { readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const PASTA_WEB = path.join(AQUI, 'web');
const URL_DEV = process.argv.find((a) => a.startsWith('--url='))?.slice('--url='.length);
const URL_APP = 'app://telinha/';

// O endereço app:// precisa se comportar como um site seguro, senão o IndexedDB e o fetch não funcionam.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

if (!app.requestSingleInstanceLock()) app.quit();

/** Entrega os arquivos de web/. Caminho que não é arquivo cai no index.html (as rotas são do Expo Router). */
function servirApp() {
  protocol.handle('app', async (pedido) => {
    const caminho = decodeURIComponent(new URL(pedido.url).pathname);
    const arquivo = path.normalize(path.join(PASTA_WEB, caminho));
    if (!arquivo.startsWith(PASTA_WEB)) return new Response('', { status: 403 });
    const existe = await stat(arquivo).then((s) => s.isFile()).catch(() => false);
    return net.fetch(pathToFileURL(existe ? arquivo : path.join(PASTA_WEB, 'index.html')).toString());
  });
}

// --- Cofre: tokens de login (Jellyfin), cifrados com o chaveiro do sistema (safeStorage). ---
const ARQUIVO_COFRE = () => path.join(app.getPath('userData'), 'cofre.json');

async function lerCofre() {
  try {
    return JSON.parse(await readFile(ARQUIVO_COFRE(), 'utf8'));
  } catch {
    return {};
  }
}

function registrarCofre() {
  ipcMain.handle('cofre:ler', async (_e, chave) => {
    const valor = (await lerCofre())[chave];
    if (!valor) return null;
    try {
      return (await safeStorage.decryptStringAsync(Buffer.from(valor, 'base64'))).result;
    } catch {
      return null;
    }
  });
  ipcMain.handle('cofre:gravar', async (_e, chave, valor) => {
    const cofre = await lerCofre();
    cofre[chave] = (await safeStorage.encryptStringAsync(String(valor))).toString('base64');
    await writeFile(ARQUIVO_COFRE(), JSON.stringify(cofre), { mode: 0o600 });
  });
  ipcMain.handle('cofre:apagar', async (_e, chave) => {
    const cofre = await lerCofre();
    delete cofre[chave];
    await writeFile(ARQUIVO_COFRE(), JSON.stringify(cofre), { mode: 0o600 });
  });
}

function criarJanela() {
  const janela = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 480,
    minHeight: 480,
    title: 'Telinha',
    backgroundColor: '#0E1116',
    icon: path.join(AQUI, '../mobile/assets/icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(AQUI, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      // Listas IPTV, guias, Jellyfin e add-ons ficam em servidores de terceiros que quase nunca
      // liberam CORS, e muitos streams são http://. A janela só carrega o código do próprio app;
      // os dados de fora são lidos como texto ou tocados no <video>, nunca executados.
      webSecurity: false,
    },
  });

  // Links para fora (site de uma lista, GitHub...) abrem no navegador, não dentro do app.
  const origemApp = new URL(URL_DEV ?? URL_APP).origin;
  janela.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  janela.webContents.on('will-navigate', (evento, url) => {
    if (new URL(url).origin === origemApp) return;
    evento.preventDefault();
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
  });

  janela.loadURL(URL_DEV ?? URL_APP);
  return janela;
}

app.whenReady().then(() => {
  servirApp();
  registrarCofre();
  const janela = criarJanela();
  app.on('second-instance', () => {
    if (janela.isMinimized()) janela.restore();
    janela.focus();
  });
});

app.on('window-all-closed', () => app.quit());
