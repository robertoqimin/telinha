// Onde ficam os arquivos da Biblioteca. No celular: cópias dentro da pasta do app.
// A versão do computador (armazemBiblioteca.web.ts) guarda só o caminho do arquivo original.
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { createVideoPlayer } from 'expo-video';
import * as VideoThumbnails from 'expo-video-thumbnails';

export type ArquivoEscolhido = { uri: string; nome: string; tamanho?: number; mimeType?: string };

/** A pasta é recriada a partir do nome do arquivo: no iPhone o caminho do app muda entre instalações. */
function pasta() {
  const dir = new Directory(Paths.document, 'biblioteca');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

export function uriDoArquivo(nome: string) {
  return new File(pasta(), nome).uri;
}

export async function existe(nome: string) {
  try {
    return new File(pasta(), nome).exists;
  } catch {
    return false;
  }
}

export async function escolherArquivos(): Promise<ArquivoEscolhido[] | null> {
  const escolha = await DocumentPicker.getDocumentAsync({
    type: ['video/*', 'audio/*', 'video/x-matroska', 'application/octet-stream'],
    multiple: true,
    copyToCacheDirectory: true,
  });
  if (escolha.canceled) return null;
  return escolha.assets.map((a) => ({ uri: a.uri, nome: a.name, tamanho: a.size, mimeType: a.mimeType }));
}

/** Arquivo escolhido que não vai entrar: apaga a cópia que o seletor deixou no cache. */
export function descartar(escolhido: ArquivoEscolhido) {
  try {
    new File(escolhido.uri).delete();
  } catch {}
}

/** Traz o arquivo escolhido para a biblioteca. Devolve o nome guardado em Midia.arquivo. */
export async function guardar(escolhido: ArquivoEscolhido, id: string, extensao: string) {
  const arquivo = `${id}.${extensao}`;
  const destino = new File(pasta(), arquivo);
  // O seletor já copiou para o cache; mover é instantâneo.
  await new File(escolhido.uri).move(destino);
  return { arquivo, tamanho: escolhido.tamanho ?? destino.size ?? 0 };
}

/** Abre o arquivo num player invisível só para ler a duração. */
export function lerDuracao(uri: string): Promise<number> {
  return new Promise((resolve) => {
    const player = createVideoPlayer({ uri });
    let feito = false;
    const terminar = (duracao: number) => {
      if (feito) return;
      feito = true;
      clearTimeout(limite);
      sub.remove();
      player.release();
      resolve(Number.isFinite(duracao) ? duracao : 0);
    };
    const sub = player.addListener('sourceLoad', ({ duration }) => terminar(duration));
    const limite = setTimeout(() => terminar(player.duration || 0), 6000);
  });
}

export async function gerarMiniatura(uri: string, id: string, duracao: number): Promise<string | undefined> {
  try {
    // Um pouco depois do começo, para fugir de telas pretas de abertura.
    const tempo = Math.min(5000, Math.max(0, duracao * 100));
    const { uri: temp } = await VideoThumbnails.getThumbnailAsync(uri, { time: tempo, quality: 0.6 });
    const nome = `${id}.jpg`;
    await new File(temp).move(new File(pasta(), nome));
    return nome;
  } catch {
    return undefined;
  }
}

/** Copia uma legenda escolhida para a biblioteca, com o nome `arquivo` (troca a que existir). */
export async function guardarLegenda(uri: string, arquivo: string) {
  const destino = new File(pasta(), arquivo);
  if (destino.exists) destino.delete();
  new File(uri).copy(destino);
}

/** Apaga um arquivo da biblioteca (vídeo, miniatura ou legenda). */
export function apagar(nome: string) {
  try {
    const f = new File(pasta(), nome);
    if (f.exists) f.delete();
  } catch {}
}

export function apagarTudo() {
  try {
    const dir = new Directory(Paths.document, 'biblioteca');
    if (dir.exists) dir.delete();
  } catch {}
}
