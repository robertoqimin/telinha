import { DependencyList, useCallback, useEffect, useRef, useState } from 'react';
import { mensagemDe } from '@telinha/core/sources/erro';

type Resultado<T> = {
  dados?: T;
  erro?: string;
  carregando: boolean;
  recarregar: () => void;
};

/** Busca dados de forma assíncrona e ignora respostas de buscas antigas. */
export function useCarregar<T>(buscar: (() => Promise<T>) | null, deps: DependencyList): Resultado<T> {
  const [dados, setDados] = useState<T>();
  const [erro, setErro] = useState<string>();
  const [carregando, setCarregando] = useState(!!buscar);
  const [versao, setVersao] = useState(0);
  const atual = useRef(0);

  useEffect(() => {
    if (!buscar) return;
    const minha = ++atual.current;
    // Fora do corpo do efeito, para não redesenhar em cascata.
    Promise.resolve()
      .then(() => {
        if (minha === atual.current) {
          setCarregando(true);
          setErro(undefined);
        }
        return buscar();
      })
      .then((d) => {
        if (minha === atual.current) setDados(d);
      })
      .catch((e) => {
        if (minha === atual.current) setErro(mensagemDe(e));
      })
      .finally(() => {
        if (minha === atual.current) setCarregando(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, versao]);

  const recarregar = useCallback(() => setVersao((v) => v + 1), []);
  return { dados, erro, carregando, recarregar };
}
