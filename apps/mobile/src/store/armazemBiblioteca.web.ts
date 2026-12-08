// Versão do computador de armazemBiblioteca.ts. No desktop (Electron) a Biblioteca guarda o caminho do
// arquivo original, sem copiar (vídeos de computador costumam ser grandes). Miniaturas e legendas ficam
// na pasta de dados do app. O Electron entrega tudo pelo endereço midia:// (ver apps/desktop/main.mjs).
// Num navegador comum não há como guardar arquivos: a Biblioteca local fica indisponível.
import { ErroAmigavel } from '@telinha/core/sources/erro';
import { lerBytes } from '../arquivoLocal';

export type ArquivoEscolhido = { uri: string; nome: string; tamanho?: number; mimeType?: string };

type PonteBiblioteca = {
  escolher: () => Promise<{ caminho: string; nome: string; tamanho: number }[] | null>;
  existe: (nome: string) => Promise<boolean>;
  gravar: (nome: string, bytes: Uint8Array) => Promise<void>;
  apagar: (nome: string) => Promise<void>;
  apagarTudo: () => Promise<void>;
};

const ponte = (globalThis as { telinhaDesktop?: { biblioteca?: PonteBiblioteca } }).telinhaDesktop?.biblioteca;

function exigirPonte() {
  if (!ponte) throw new ErroAmigavel('Os arquivos do computador funcionam no app Telinha para computador.');
  return ponte;
}

/** `nome` é o caminho do vídeo original ou o nome de uma miniatura/legenda da pasta de dados. */
export function uriDoArquivo(nome: string) {
  return `midia://local/${encodeURIComponent(nome)}`;
}

export async function existe(nome: string) {
  return ponte ? ponte.existe(nome).catch(() => false) : false;
}

export async function escolherArquivos(): Promise<ArquivoEscolhido[] | null> {
  const escolhidos = await exigirPonte().escolher();
  return escolhidos?.map((a) => ({ uri: a.caminho, nome: a.nome, tamanho: a.tamanho })) ?? null;
}

export function descartar(_escolhido: ArquivoEscolhido) {}

/** O arquivo fica onde está: a Biblioteca guarda o caminho. */
export async function guardar(escolhido: ArquivoEscolhido, _id: string, _extensao: string) {
  return { arquivo: escolhido.uri, tamanho: escolhido.tamanho ?? 0 };
}

/** Abre o arquivo num <video> invisível e espera os dados (ou desiste depois de `limiteMs`). */
function abrirVideo(uri: string, limiteMs: number) {
  const video = document.createElement('video');
  video.preload = 'metadata';
  video.muted = true;
  video.crossOrigin = 'anonymous';
  video.src = uri;
  const fechar = () => {
    video.removeAttribute('src');
    video.load();
  };
  const esperar = (evento: 'loadedmetadata' | 'seeked') =>
    new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), limiteMs);
      video.addEventListener(evento, () => (clearTimeout(timer), resolve(true)), { once: true });
      video.addEventListener('error', () => (clearTimeout(timer), resolve(false)), { once: true });
    });
  return { video, fechar, esperar };
}

export async function lerDuracao(uri: string) {
  const { video, fechar, esperar } = abrirVideo(uri, 6000);
  const ok = await esperar('loadedmetadata');
  const duracao = ok && Number.isFinite(video.duration) ? video.duration : 0;
  fechar();
  return duracao;
}

export async function gerarMiniatura(uri: string, id: string, duracao: number): Promise<string | undefined> {
  const { video, fechar, esperar } = abrirVideo(uri, 8000);
  try {
    if (!(await esperar('loadedmetadata')) || !video.videoWidth) return undefined;
    // Um pouco depois do começo, para fugir de telas pretas de abertura (igual ao celular).
    const vaiPular = esperar('seeked');
    video.currentTime = Math.min(5, Math.max(0, duracao * 0.1));
    if (!(await vaiPular)) return undefined;

    const largura = Math.min(480, video.videoWidth);
    const canvas = document.createElement('canvas');
    canvas.width = largura;
    canvas.height = Math.round((video.videoHeight / video.videoWidth) * largura);
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imagem = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.7));
    if (!imagem) return undefined;
    const nome = `${id}.jpg`;
    await exigirPonte().gravar(nome, new Uint8Array(await imagem.arrayBuffer()));
    return nome;
  } catch {
    return undefined;
  } finally {
    fechar();
  }
}

/** Guarda na pasta de dados a legenda escolhida (na web o seletor devolve um endereço blob:). */
export async function guardarLegenda(uri: string, arquivo: string) {
  await exigirPonte().gravar(arquivo, await lerBytes(uri));
}

export function apagar(nome: string) {
  ponte?.apagar(nome).catch(() => {});
}

export function apagarTudo() {
  ponte?.apagarTudo().catch(() => {});
}
