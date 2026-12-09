// Telinha para computador (Linux, Windows, macOS): uma janela do Electron com a versão web do app.
//
// - Em desenvolvimento (npm run desktop:dev) carrega o servidor do Expo: electron . --url=http://localhost:8081
// - Empacotado, serve a pasta web/ (gerada por `expo export -p web`) pelo endereço app://telinha.
import { app, BrowserWindow, dialog, ipcMain, net, protocol, safeStorage, session, shell } from 'electron';
import { spawn } from 'node:child_process';
import { closeSync, createReadStream, openSync } from 'node:fs';
import { access, constants, mkdir, readFile, rm, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const PASTA_WEB = path.join(AQUI, 'web');
const URL_DEV = process.argv.find((a) => a.startsWith('--url='))?.slice('--url='.length);
const URL_APP = 'app://telinha/';

// O endereço app:// precisa se comportar como um site seguro, senão o IndexedDB e o fetch não funcionam.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
  // Vídeos da Biblioteca. corsEnabled deixa o app desenhar o vídeo num <canvas> para gerar a miniatura.
  { scheme: 'midia', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
]);

// Segunda cópia do app: só avisa a primeira (evento second-instance) e sai, sem abrir janela.
const primeiraInstancia = app.requestSingleInstanceLock();
if (!primeiraInstancia) app.quit();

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

// --- Biblioteca: vídeos e áudios do computador. O app guarda o caminho do arquivo original (não copia);
// miniaturas e legendas ficam na pasta de dados, em biblioteca/. ---
const PASTA_BIBLIOTECA = () => path.join(app.getPath('userData'), 'biblioteca');

const TIPOS = {
  mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', mkv: 'video/x-matroska', webm: 'video/webm',
  '3gp': 'video/3gpp', mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav',
  ogg: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac', jpg: 'image/jpeg', srt: 'text/plain', vtt: 'text/vtt',
};
const EXTENSOES_MIDIA = ['mp4', 'm4v', 'mov', 'mkv', 'webm', '3gp', 'mp3', 'm4a', 'aac', 'wav', 'ogg', 'opus', 'flac'];

/**
 * Caminho absoluto só vale para vídeo e áudio (os da pessoa, fora da pasta do app). Miniaturas e
 * legendas (jpg, srt, vtt) só dentro de biblioteca/. Assim o endereço não lê outros arquivos do computador.
 */
function arquivoPermitido(alvo) {
  const texto = String(alvo);
  if (!path.isAbsolute(texto)) return arquivoInterno(texto);
  return EXTENSOES_MIDIA.includes(path.extname(texto).slice(1).toLowerCase()) ? texto : null;
}

/** Nome de arquivo dentro de biblioteca/ (sem pastas, para não sair dela). */
function arquivoInterno(nome) {
  const base = path.basename(String(nome));
  return base && base !== '.' && base !== '..' ? path.join(PASTA_BIBLIOTECA(), base) : null;
}

/** midia://local/<caminho absoluto ou nome em biblioteca/>, com suporte a Range (para pular no vídeo). */
function servirMidia() {
  protocol.handle('midia', async (pedido) => {
    const alvo = decodeURIComponent(new URL(pedido.url).pathname.slice(1));
    const arquivo = arquivoPermitido(alvo);
    const extensao = path.extname(arquivo ?? '').slice(1).toLowerCase();
    if (!arquivo || !TIPOS[extensao]) return new Response('', { status: 403 });
    const info = await stat(arquivo).catch(() => null);
    if (!info?.isFile()) return new Response('', { status: 404 });

    const cabecalhos = {
      'Content-Type': TIPOS[extensao],
      'Accept-Ranges': 'bytes',
      'Access-Control-Allow-Origin': '*',
    };
    const faixa = /bytes=(\d*)-(\d*)/.exec(pedido.headers.get('Range') ?? '');
    if (!faixa) {
      const corpo = Readable.toWeb(createReadStream(arquivo));
      return new Response(corpo, { status: 200, headers: { ...cabecalhos, 'Content-Length': String(info.size) } });
    }
    const inicio = faixa[1] ? Number(faixa[1]) : Math.max(0, info.size - Number(faixa[2]));
    const fim = faixa[1] && faixa[2] ? Math.min(Number(faixa[2]), info.size - 1) : info.size - 1;
    if (inicio >= info.size || inicio > fim) {
      return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${info.size}` } });
    }
    const corpo = Readable.toWeb(createReadStream(arquivo, { start: inicio, end: fim }));
    return new Response(corpo, {
      status: 206,
      headers: { ...cabecalhos, 'Content-Range': `bytes ${inicio}-${fim}/${info.size}`, 'Content-Length': String(fim - inicio + 1) },
    });
  });
}

function registrarBiblioteca() {
  ipcMain.handle('biblioteca:escolher', async (evento) => {
    const janela = BrowserWindow.fromWebContents(evento.sender);
    const { canceled, filePaths } = await dialog.showOpenDialog(janela, {
      title: 'Adicionar vídeos e áudios',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Vídeos e áudios', extensions: EXTENSOES_MIDIA },
        { name: 'Todos os arquivos', extensions: ['*'] },
      ],
    });
    if (canceled) return null;
    return Promise.all(
      filePaths.map(async (caminho) => ({
        caminho,
        nome: path.basename(caminho),
        tamanho: (await stat(caminho).catch(() => null))?.size ?? 0,
      })),
    );
  });
  ipcMain.handle('biblioteca:existe', async (_e, nome) => {
    const arquivo = arquivoPermitido(nome);
    return !!arquivo && (await stat(arquivo).then((i) => i.isFile(), () => false));
  });
  ipcMain.handle('biblioteca:gravar', async (_e, nome, bytes) => {
    const arquivo = arquivoInterno(nome);
    if (!arquivo) throw new Error('nome inválido');
    await mkdir(PASTA_BIBLIOTECA(), { recursive: true });
    await writeFile(arquivo, Buffer.from(bytes));
  });
  // Só apaga o que o app criou (miniaturas e legendas); os vídeos originais da pessoa nunca.
  ipcMain.handle('biblioteca:apagar', async (_e, nome) => {
    if (path.isAbsolute(String(nome))) return;
    const arquivo = arquivoInterno(nome);
    if (arquivo) await unlink(arquivo).catch(() => {});
  });
  ipcMain.handle('biblioteca:apagar-tudo', () => rm(PASTA_BIBLIOTECA(), { recursive: true, force: true }));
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

// Gravar é ler o arquivo, mudar e escrever de novo: dois pedidos ao mesmo tempo (ex.: vários servidores
// migrando o token na abertura) perderiam um deles. A fila faz um de cada vez.
let filaCofre = Promise.resolve();
function naFilaDoCofre(tarefa) {
  const vez = filaCofre.then(tarefa, tarefa);
  filaCofre = vez.catch(() => {});
  return vez;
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
  ipcMain.handle('cofre:gravar', (_e, chave, valor) =>
    naFilaDoCofre(async () => {
      const cofre = await lerCofre();
      cofre[chave] = (await safeStorage.encryptStringAsync(String(valor))).toString('base64');
      await writeFile(ARQUIVO_COFRE(), JSON.stringify(cofre), { mode: 0o600 });
    }),
  );
  ipcMain.handle('cofre:apagar', (_e, chave) =>
    naFilaDoCofre(async () => {
      const cofre = await lerCofre();
      delete cofre[chave];
      await writeFile(ARQUIVO_COFRE(), JSON.stringify(cofre), { mode: 0o600 });
    }),
  );
}

// --- Player externo: canais em formatos que o Chromium não mostra (HEVC no Linux) abrem no mpv ou VLC. ---

/** Onde procurar cada player, além do PATH (no macOS e no Windows os apps não ficam no PATH). */
const PLAYERS = [
  {
    nome: 'mpv',
    executaveis: ['mpv', '/opt/homebrew/bin/mpv', '/usr/local/bin/mpv', '/Applications/mpv.app/Contents/MacOS/mpv'],
    argumentos: (url, { titulo, referer, userAgent }) => [
      ...(titulo ? [`--force-media-title=${titulo}`] : []),
      ...(referer ? [`--referrer=${referer}`] : []),
      ...(userAgent ? [`--user-agent=${userAgent}`] : []),
      '--',
      url,
    ],
  },
  {
    nome: 'VLC',
    executaveis: [
      'vlc',
      '/Applications/VLC.app/Contents/MacOS/VLC',
      'C:\\Program Files\\VideoLAN\\VLC\\vlc.exe',
      'C:\\Program Files (x86)\\VideoLAN\\VLC\\vlc.exe',
    ],
    argumentos: (url, { titulo, referer, userAgent }) => [
      ...(titulo ? [`--meta-title=${titulo}`] : []),
      ...(referer ? [`--http-referrer=${referer}`] : []),
      ...(userAgent ? [`--http-user-agent=${userAgent}`] : []),
      url,
    ],
  },
];

async function acharExecutavel(nomeOuCaminho) {
  const extensoes = process.platform === 'win32' ? ['.exe', ''] : [''];
  const candidatos = path.isAbsolute(nomeOuCaminho)
    ? [nomeOuCaminho]
    : (process.env.PATH ?? '').split(path.delimiter).flatMap((pasta) => extensoes.map((ext) => path.join(pasta, nomeOuCaminho + ext)));
  for (const candidato of candidatos) {
    const ok = await access(candidato, process.platform === 'win32' ? constants.F_OK : constants.X_OK).then(() => true, () => false);
    if (ok) return candidato;
  }
  return null;
}

function registrarPlayerExterno() {
  ipcMain.handle('tocar-fora', async (_e, url, opcoes = {}) => {
    // Só links de rede: nada de arquivos locais nem algo que o player leia como opção.
    if (typeof url !== 'string' || !/^(https?|rtmps?|rtsp):\/\//i.test(url)) return null;
    const headers = opcoes.headers ?? {};
    const dados = { titulo: opcoes.titulo, referer: headers.Referer, userAgent: headers['User-Agent'] };
    for (const player of PLAYERS) {
      for (const nome of player.executaveis) {
        const executavel = await acharExecutavel(nome);
        if (!executavel) continue;
        // A saída do player vai para um log na pasta de dados, para entender quando ele não abre.
        const log = openSync(path.join(app.getPath('userData'), 'player-externo.log'), 'w');
        try {
          spawn(executavel, player.argumentos(url, dados), { detached: true, stdio: ['ignore', log, log] }).unref();
        } finally {
          // O player recebeu a própria cópia do arquivo; a do app pode fechar.
          closeSync(log);
        }
        return player.nome;
      }
    }
    return null;
  });
}

// --- Acesso a servidores de terceiros. Listas IPTV, guias, Jellyfin e add-ons quase nunca liberam CORS.
// Em vez de desligar a segurança da janela inteira (webSecurity: false, que também deixava ler file://),
// o processo principal libera só as respostas dos pedidos de rede do app. ---
function liberarServidoresDeFora(origemApp) {
  session.defaultSession.webRequest.onHeadersReceived((detalhes, responder) => {
    let origem;
    try {
      origem = new URL(detalhes.url);
    } catch {
      return responder({});
    }
    // Só http(s) de fora; o próprio app (e o Metro, em desenvolvimento) fica como está.
    if (!/^https?:$/.test(origem.protocol) || origem.origin === origemApp) return responder({});
    const cabecalhos = {};
    for (const [nome, valor] of Object.entries(detalhes.responseHeaders ?? {})) {
      if (!/^access-control-/i.test(nome)) cabecalhos[nome] = valor;
    }
    cabecalhos['Access-Control-Allow-Origin'] = ['*'];
    // "*" não cobre Authorization (o Jellyfin manda o token nele): vai pelo nome.
    cabecalhos['Access-Control-Allow-Headers'] = ['*, Authorization'];
    cabecalhos['Access-Control-Allow-Methods'] = ['GET, HEAD, POST, PUT, DELETE, OPTIONS'];
    cabecalhos['Access-Control-Expose-Headers'] = ['*'];
    // A consulta prévia (OPTIONS) de servidor que não conhece CORS costuma voltar com erro: vira "pode".
    const consultaPrevia = detalhes.method === 'OPTIONS';
    responder({ responseHeaders: cabecalhos, ...(consultaPrevia ? { statusLine: 'HTTP/1.1 204 No Content' } : {}) });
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
    icon: path.join(AQUI, 'recursos/icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(AQUI, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      // CORS dos servidores de fora fica com liberarServidoresDeFora(). Muitos streams e listas são
      // http://, e o app empacotado roda em app:// (seguro): sem isto, o Chromium bloquearia o http.
      allowRunningInsecureContent: true,
    },
  });

  // Links para fora (site de uma lista, GitHub...) abrem no navegador, não dentro do app.
  const origemApp = new URL(URL_DEV ?? URL_APP).origin;
  liberarServidoresDeFora(origemApp);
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

if (primeiraInstancia) app.whenReady().then(() => {
  servirApp();
  servirMidia();
  registrarBiblioteca();
  registrarCofre();
  registrarPlayerExterno();
  const janela = criarJanela();
  app.on('second-instance', () => {
    if (janela.isMinimized()) janela.restore();
    janela.focus();
  });
});

app.on('window-all-closed', () => app.quit());
