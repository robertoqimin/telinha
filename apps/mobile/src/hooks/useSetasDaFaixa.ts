// No celular a faixa rola com o dedo: não há setas. A versão web/desktop fica em useSetasDaFaixa.web.ts.
import type { RefObject } from 'react';

export type SetasDaFaixa = { voltar: boolean; avancar: boolean; rolar: (lado: 1 | -1) => void };

export function useSetasDaFaixa(_faixa: RefObject<unknown>): SetasDaFaixa | null {
  return null;
}
