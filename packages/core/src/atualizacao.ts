// Versão nova do Telinha: a última Release publicada no GitHub, comparada com a versão instalada.

/** Repositório das Releases (onde ficam o APK e os pacotes do desktop). */
export const REPOSITORIO = 'robertoqimin/telinha';

export type ArquivoRelease = { nome: string; url: string };

export type Release = {
  /** Versão sem o "v" da tag ("0.5.0"). */
  versao: string;
  /** Página da Release, com as notas e todos os arquivos. */
  pagina: string;
  arquivos: ArquivoRelease[];
};

export type PlataformaDownload = 'android' | 'ios' | 'windows' | 'linux' | 'mac' | 'web';

/** "v0.5.0", "0.5.0", "v1.2" → [0, 5, 0], [1, 2]. Texto depois de "-" (ex.: "-beta") é ignorado. */
function partes(versao: string) {
  return versao
    .trim()
    .replace(/^v/i, '')
    .split('-')[0]
    .split('.')
    .map((p) => Number.parseInt(p, 10) || 0);
}

/** A versão `nova` vem depois da `atual`? Compara número por número (0.10.0 é depois de 0.9.0). */
export function ehMaisNova(nova: string, atual: string) {
  const a = partes(nova);
  const b = partes(atual);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x !== y) return x > y;
  }
  return false;
}

/**
 * O que o botão "Baixar" abre em cada aparelho: o próprio arquivo quando há um só jeito de
 * instalar (APK no Android, instalador no Windows); senão, a página da Release.
 */
export function linkParaBaixar(release: Release, plataforma: PlataformaDownload) {
  const achar = (teste: RegExp) => release.arquivos.find((a) => teste.test(a.nome))?.url;
  if (plataforma === 'android') return achar(/\.apk$/i) ?? release.pagina;
  if (plataforma === 'windows') return achar(/\.exe$/i) ?? release.pagina;
  // Linux tem AppImage, .deb e pacman: a pessoa escolhe o que usa na página.
  return release.pagina;
}

type RespostaGitHub = {
  tag_name?: string;
  html_url?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: { name?: string; browser_download_url?: string }[];
};

/** Lê a resposta de /releases/latest do GitHub. */
export function lerRelease(json: RespostaGitHub): Release | undefined {
  if (!json.tag_name || !json.html_url || json.draft || json.prerelease) return undefined;
  return {
    versao: json.tag_name.replace(/^v/i, ''),
    pagina: json.html_url,
    arquivos: (json.assets ?? [])
      .filter((a) => a.name && a.browser_download_url)
      .map((a) => ({ nome: a.name!, url: a.browser_download_url! })),
  };
}

/** A última Release publicada (sem rascunhos nem pré-lançamentos). */
export async function ultimaRelease(sinal?: AbortSignal): Promise<Release | undefined> {
  const r = await fetch(`https://api.github.com/repos/${REPOSITORIO}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json' },
    signal: sinal,
  });
  if (!r.ok) return undefined;
  return lerRelease((await r.json()) as RespostaGitHub);
}
