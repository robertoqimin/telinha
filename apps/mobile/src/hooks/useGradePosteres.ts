import { useWindowDimensions } from 'react-native';
import { LARGURA_POSTER } from '../tamanhos';

/** Margem lateral das telas de grade. */
export const MARGEM_GRADE = 16;
/** Espaço entre os pôsteres. */
export const ESPACO_GRADE = 12;

/**
 * Grade de pôsteres que ocupa a largura toda: quantas colunas do tamanho dos pôsteres das faixas
 * cabem, e a largura exata de cada um para a última coluna encostar na margem (sem sobrar espaço
 * à direita na janela larga do computador).
 */
export function useGradePosteres() {
  const { width } = useWindowDimensions();
  const util = width - MARGEM_GRADE * 2;
  const colunas = Math.max(3, Math.floor((util + ESPACO_GRADE) / (LARGURA_POSTER + ESPACO_GRADE)));
  const largura = Math.floor((util - ESPACO_GRADE * (colunas - 1)) / colunas);
  return { colunas, largura };
}
