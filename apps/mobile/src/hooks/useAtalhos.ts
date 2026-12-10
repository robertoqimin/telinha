// Atalhos do player no Android: teclado físico (tablet) e controle remoto (TV). As teclas chegam
// pelo módulo nativo em modules/telinha-teclas. No iPhone (e no Expo Go) o módulo não existe e isto
// não faz nada. A versão web/desktop fica em useAtalhos.web.ts.
import { NativeModule, requireOptionalNativeModule } from 'expo';
import { useEffect, useRef } from 'react';

/** Teclas do player (" ", "arrowleft", "f"...) e o que cada uma faz. */
export type Atalhos = Record<string, () => void>;

type Eventos = { onTecla: (evento: { codigo: number; repete: boolean }) => void };
declare class TeclasNativas extends NativeModule<Eventos> {
  /** Quais teclas (KeyEvent.KEYCODE_*) o app quer receber; o resto segue para o Android. */
  capturar(codigos: number[]): void;
}
const nativo = requireOptionalNativeModule<TeclasNativas>('TelinhaTeclas');

/**
 * Cada código de tecla do Android e os atalhos que ele aciona, na ordem de preferência.
 * As setas só chegam do teclado: as do controle remoto continuam movendo o foco (ver o módulo).
 */
const TECLAS: [codigo: number, atalhos: string[]][] = [
  [62, [' ']], // espaço
  [39, ['k']],
  [21, ['arrowleft']],
  [22, ['arrowright']],
  [19, ['arrowup']],
  [20, ['arrowdown']],
  [42, ['n']],
  [44, ['p']],
  [41, ['m']],
  [34, ['f']],
  [37, ['i']],
  [40, ['l']],
  [111, ['escape']],
  // Controle remoto e teclas de mídia.
  [85, [' ']], // play/pausa
  [87, ['n', 'arrowright']], // próxima faixa
  [88, ['p', 'arrowleft']], // faixa anterior
  [166, ['n', 'arrowright']], // canal +
  [167, ['p', 'arrowleft']], // canal −
];

/** Atalhos que fazem sentido repetir com a tecla segurada (volume). */
const REPETEM = new Set(['arrowup', 'arrowdown']);

/** Liga as teclas enquanto a tela está aberta. As chaves são as mesmas da versão web. */
export function useAtalhos(atalhos: Atalhos) {
  // Sempre o mapa mais novo, sem refazer a ligação a cada render.
  const atual = useRef(atalhos);
  useEffect(() => {
    atual.current = atalhos;
  });

  // Só religa quando muda o conjunto de teclas (ex.: o painel de lista aparece ou some).
  const nomes = Object.keys(atalhos).sort().join('|');
  useEffect(() => {
    if (!nativo) return;
    const usados = new Set(nomes.split('|'));
    nativo.capturar(TECLAS.filter(([, a]) => a.some((n) => usados.has(n))).map(([codigo]) => codigo));
    const inscricao = nativo.addListener('onTecla', ({ codigo, repete }) => {
      const nome = TECLAS.find(([c]) => c === codigo)?.[1].find((n) => atual.current[n]);
      if (!nome || (repete && !REPETEM.has(nome))) return;
      atual.current[nome]();
    });
    return () => {
      inscricao.remove();
      nativo.capturar([]);
    };
  }, [nomes]);
}
