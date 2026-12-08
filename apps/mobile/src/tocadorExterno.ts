// Abrir um vídeo num player de fora do app (mpv, VLC). Só existe no desktop: ver tocadorExterno.web.ts.

export type OpcoesTocadorExterno = { titulo?: string; headers?: Record<string, string> };

/** Se este aparelho consegue abrir vídeos num player externo. */
export const temTocadorExterno = false;

/** Abre o vídeo no player externo. Devolve o nome do player usado, ou null se não há nenhum instalado. */
export async function abrirNoTocadorExterno(_url: string, _opcoes: OpcoesTocadorExterno = {}): Promise<string | null> {
  return null;
}
