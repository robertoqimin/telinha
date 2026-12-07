// Canais de cada lista, um arquivo .json por lista na pasta do app.
// Antes ficavam no AsyncStorage, que no Android tem limite de 6 MB no total e não lê bem valores
// acima de ~2 MB: uma lista de ~7 mil canais já não abria. Arquivo não tem esse limite.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { type Channel } from '@telinha/core/types';

/** Chave antiga no AsyncStorage (lida uma vez para migrar). */
const PREFIXO_ANTIGO = 'canais:v1:';

function pasta() {
  const dir = new Directory(Paths.document, 'listas');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

// O id da lista vira nome de arquivo: só letras, números, - e _.
const arquivoDa = (id: string) => new File(pasta(), `${encodeURIComponent(id).replace(/%/g, '_')}.json`);

/**
 * Lê os canais de uma lista. Na primeira vez depois da atualização, traz do AsyncStorage
 * para o arquivo e apaga a cópia antiga. Arquivo estragado devolve null (a lista é baixada de novo).
 */
export async function lerCanais(id: string): Promise<Channel[] | null> {
  const arquivo = arquivoDa(id);
  try {
    if (arquivo.exists) return JSON.parse(await arquivo.text()) as Channel[];
  } catch {
    return null;
  }
  try {
    const antigo = await AsyncStorage.getItem(PREFIXO_ANTIGO + id);
    if (!antigo) return null;
    const canais = JSON.parse(antigo) as Channel[];
    await gravarCanais(id, canais);
    await AsyncStorage.removeItem(PREFIXO_ANTIGO + id);
    return canais;
  } catch {
    return null;
  }
}

export async function gravarCanais(id: string, canais: Channel[]) {
  const arquivo = arquivoDa(id);
  if (!arquivo.exists) arquivo.create();
  arquivo.write(JSON.stringify(canais));
}

export async function apagarCanais(id: string) {
  try {
    const arquivo = arquivoDa(id);
    if (arquivo.exists) arquivo.delete();
  } catch {}
  await AsyncStorage.removeItem(PREFIXO_ANTIGO + id).catch(() => {});
}
