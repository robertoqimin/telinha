// O que dá para adicionar no app, num lugar só: o + da Biblioteca, "Adicionar lista ou fonte"
// dos Ajustes e o botão "Adicionar" da barra superior do computador usam estas opções.
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { avisar } from './components/Dialogo';
import { mostrarOpcoes } from './components/FolhaOpcoes';
import { ErroAmigavel } from '@telinha/core/sources/erro';
import { MENSAGEM_FORMATO, useBiblioteca } from './store/biblioteca';
import { APARELHO, ICONE_APARELHO_CONTORNO } from './textos';

/** Escolhe vídeos e áudios do aparelho e põe na Biblioteca. */
export async function importarArquivos() {
  try {
    const resultado = await useBiblioteca.getState().importar();
    if (resultado?.recusadas.length) {
      avisar(
        resultado.recusadas.length === 1 ? 'Arquivo não adicionado' : 'Alguns arquivos não foram adicionados',
        `${MENSAGEM_FORMATO}\n\n${resultado.recusadas.join('\n')}\n\nUse MP4 para vídeo e MP3 para áudio.`,
      );
    }
  } catch (e) {
    avisar('Não consegui importar', e instanceof ErroAmigavel ? e.message : 'Tente de novo ou escolha outro arquivo.');
  }
}

const LISTA = {
  texto: 'Lista de canais',
  // No computador não há leitor de QR code (seria pela webcam).
  descricao: Platform.OS === 'web' ? 'Lista IPTV por link ou arquivo .m3u.' : 'Lista IPTV por link, arquivo .m3u ou QR code.',
  icone: 'tv-outline',
  acao: () => router.push('/listas/adicionar'),
} as const;

const ARQUIVOS = {
  texto: `Vídeo ou áudio do ${APARELHO}`,
  descricao: 'MP4, MKV ou MP3 baixados. Tocam sem internet.',
  // No computador o ícone de monitor ficaria igual ao da lista de canais: uma pasta diferencia.
  icone: Platform.OS === 'web' ? 'folder-open-outline' : ICONE_APARELHO_CONTORNO,
  acao: importarArquivos,
} as const;

const SERVIDOR = {
  texto: 'Servidor Jellyfin',
  descricao: 'Suas séries e filmes no servidor de casa.',
  icone: 'server-outline',
  acao: () => router.push('/fontes/adicionar'),
} as const;

const ADDON = {
  texto: 'Add-on do Stremio',
  descricao: 'Catálogos e links de um add-on, pelo endereço.',
  icone: 'extension-puzzle-outline',
  acao: () => router.push('/fontes/addon'),
} as const;

/** + da Biblioteca: arquivo do aparelho, servidor ou add-on. */
export function adicionarNaBiblioteca() {
  mostrarOpcoes('Adicionar à Biblioteca', [ARQUIVOS, SERVIDOR, ADDON]);
}

/** Ajustes → "Adicionar lista ou fonte": lista de canais, servidor ou add-on. */
export function adicionarListaOuFonte() {
  mostrarOpcoes('Adicionar', [LISTA, SERVIDOR, ADDON]);
}

/** Botão "Adicionar" da barra superior (computador): tudo. */
export function adicionarQualquerCoisa() {
  mostrarOpcoes('Adicionar', [LISTA, ARQUIVOS, SERVIDOR, ADDON]);
}
