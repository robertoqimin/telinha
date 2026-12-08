// Versão web/desktop de tocadorExterno.ts. No desktop (Electron) a ponte do preload abre o mpv ou o VLC;
// num navegador comum não há como abrir programas, então não há player externo.
import type { OpcoesTocadorExterno } from './tocadorExterno';

export type { OpcoesTocadorExterno };

type Ponte = { tocarFora?: (url: string, opcoes: OpcoesTocadorExterno) => Promise<string | null> };

const ponte = (globalThis as { telinhaDesktop?: Ponte }).telinhaDesktop;

export const temTocadorExterno = !!ponte?.tocarFora;

export async function abrirNoTocadorExterno(url: string, opcoes: OpcoesTocadorExterno = {}) {
  return ponte?.tocarFora ? ponte.tocarFora(url, opcoes) : null;
}
