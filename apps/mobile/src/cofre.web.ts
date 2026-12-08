// Versão web/desktop de cofre.ts.
// No desktop (Electron) os segredos vão para o chaveiro do sistema, pela ponte do preload (apps/desktop).
// Num navegador comum não há chaveiro: ficam no localStorage, como um site que lembra o login.

type CofreDesktop = {
  ler: (chave: string) => Promise<string | null>;
  gravar: (chave: string, valor: string) => Promise<void>;
  apagar: (chave: string) => Promise<void>;
};

const desktop = (globalThis as { telinhaDesktop?: { cofre: CofreDesktop } }).telinhaDesktop?.cofre;
const PREFIXO = 'cofre:';

export async function lerSegredo(chave: string) {
  if (desktop) return desktop.ler(chave);
  return localStorage.getItem(PREFIXO + chave);
}

export async function gravarSegredo(chave: string, valor: string) {
  if (desktop) return desktop.gravar(chave, valor);
  localStorage.setItem(PREFIXO + chave, valor);
}

export async function apagarSegredo(chave: string) {
  if (desktop) return desktop.apagar(chave);
  localStorage.removeItem(PREFIXO + chave);
}
