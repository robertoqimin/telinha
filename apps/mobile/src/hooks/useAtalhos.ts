// No celular não há teclado: os atalhos só existem na versão web/desktop (useAtalhos.web.ts).

/** Teclas do player (" ", "arrowleft", "f"...) e o que cada uma faz. */
export type Atalhos = Record<string, () => void>;

export function useAtalhos(_atalhos: Atalhos) {}
