// Ler arquivos escolhidos pela pessoa e entregar um arquivo gerado pelo app.
// Esta é a versão do celular; a da web/desktop fica em arquivoLocal.web.ts.
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Texto de um arquivo escolhido no DocumentPicker. */
export function lerTexto(uri: string) {
  return new File(uri).text();
}

/** Bytes de um arquivo escolhido no DocumentPicker. */
export async function lerBytes(uri: string) {
  return new Uint8Array(await new File(uri).arrayBuffer());
}

/**
 * Grava um .json e abre o compartilhar do celular (Drive, WhatsApp, Arquivos…).
 * Só o arquivo mais novo com o mesmo prefixo fica no cache. Devolve false se o celular não deixa compartilhar.
 */
export async function entregarJson(prefixo: string, nome: string, texto: string, titulo: string) {
  try {
    for (const item of new Directory(Paths.cache).list()) {
      if (item instanceof File && item.name.startsWith(prefixo) && item.name.endsWith('.json')) item.delete();
    }
  } catch {}
  const arquivo = new File(Paths.cache, nome);
  arquivo.create();
  arquivo.write(texto);
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(arquivo.uri, { mimeType: 'application/json', dialogTitle: titulo, UTI: 'public.json' });
  return true;
}
