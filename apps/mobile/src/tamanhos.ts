// Tamanhos que mudam entre o celular, o tablet e o computador (versão web/desktop), como em textos.ts.
import { Dimensions, Platform } from 'react-native';

const computador = Platform.OS === 'web';

/** Menor lado (em dp) a partir do qual o aparelho é um tablet, a regra usual do Android. */
const MENOR_LADO_TABLET = 600;

/**
 * Tablet: aparelho de toque com tela grande. O menor lado da tela não muda ao girar, então isto
 * vale para a vida toda do app (um celular deitado continua sendo celular).
 */
const { width: larguraTela, height: alturaTela } = Dimensions.get('screen');
export const ehTablet = !computador && Math.min(larguraTela, alturaTela) >= MENOR_LADO_TABLET;

/** Telas onde cabem capas maiores: computador e tablet. */
const telaGrande = computador || ehTablet;

/** Largura dos pôsteres (2:3) e cartões de canal nas faixas horizontais. */
export const LARGURA_POSTER = telaGrande ? 164 : 116;

/** Largura dos cartões largos (16:9) de "Continuar assistindo". */
export const LARGURA_LARGO = telaGrande ? 240 : 168;

/** Linhas do nome embaixo da capa: em tela grande uma só, para as faixas ficarem alinhadas. */
export const LINHAS_NOME = telaGrande ? 1 : 2;

/** Largura da janela a partir da qual o layout largo troca as abas de baixo por uma barra no topo. */
export const JANELA_COM_BARRA_SUPERIOR = 900;

/**
 * Layout largo (barra no topo, página do título larga, grade de canais, menus no centro...): no
 * computador e no tablet, com a janela larga o bastante. No tablet em pé (menos de 900 dp) fica o
 * layout de sempre, com as abas embaixo; deitado, vira o largo.
 */
export function temBarraSuperior(larguraDaJanela: number) {
  return (computador || ehTablet) && larguraDaJanela >= JANELA_COM_BARRA_SUPERIOR;
}

/** Se há mouse: coisas que só aparecem ao passar o mouse precisam de outro jeito no toque. */
export const temMouse = computador;
