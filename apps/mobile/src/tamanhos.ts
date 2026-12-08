// Tamanhos que mudam entre o celular e o computador (versão web/desktop), como em textos.ts.
import { Platform } from 'react-native';

const computador = Platform.OS === 'web';

/** Largura dos pôsteres (2:3) e cartões de canal nas faixas horizontais. */
export const LARGURA_POSTER = computador ? 164 : 116;

/** Largura dos cartões largos (16:9) de "Continuar assistindo". */
export const LARGURA_LARGO = computador ? 240 : 168;

/** Linhas do nome embaixo da capa: no computador uma só, para as faixas ficarem alinhadas. */
export const LINHAS_NOME = computador ? 1 : 2;

/** Largura da janela a partir da qual o computador mostra as abas numa barra lateral, em vez de embaixo. */
export const JANELA_COM_BARRA_LATERAL = 900;

/** Largura da barra lateral das abas. */
export const LARGURA_BARRA_LATERAL = 200;

/** Se a janela mostra as abas na barra lateral (só no computador). */
export function temBarraLateral(larguraDaJanela: number) {
  return computador && larguraDaJanela >= JANELA_COM_BARRA_LATERAL;
}
