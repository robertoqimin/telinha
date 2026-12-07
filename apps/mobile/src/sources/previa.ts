import { File } from 'expo-file-system';
import { baixarTexto, ErroLista } from '@telinha/core/sources/baixarLista';
import { parseM3U, pareceM3U } from '@telinha/core/sources/m3u';

export type Previa = {
  texto: string;
  totalCanais: number;
  totalCategorias: number;
  exemplos: string[];
};

/** Valida o texto e monta a prévia ("142 canais, 9 categorias"). */
export function montarPrevia(texto: string): Previa {
  if (!pareceM3U(texto)) throw new ErroLista('Esse link não parece uma lista IPTV.');
  const { canais } = parseM3U(texto);
  if (!canais.length) throw new ErroLista('A lista está vazia ou não tem nenhum canal válido.');
  const categorias = new Set(canais.flatMap((c) => c.categorias));
  return {
    texto,
    totalCanais: canais.length,
    totalCategorias: categorias.size,
    exemplos: canais.slice(0, 4).map((c) => c.nome),
  };
}

export function urlValida(url: string): boolean {
  return /^https?:\/\/[^\s]+$/i.test(url.trim());
}

export async function previaDeUrl(url: string): Promise<Previa> {
  if (!urlValida(url)) throw new ErroLista('Digite um link começando com http:// ou https://');
  return montarPrevia(await baixarTexto(url.trim()));
}

export async function previaDeArquivo(uri: string): Promise<Previa> {
  let texto: string;
  try {
    texto = await new File(uri).text();
  } catch {
    throw new ErroLista('Não consegui ler esse arquivo.');
  }
  return montarPrevia(texto);
}
