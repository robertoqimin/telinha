// Palavras que mudam entre o celular e o computador (versão web/desktop).
import { Platform } from 'react-native';

const computador = Platform.OS === 'web';

/** "celular" ou "computador": "deste celular", "do computador"... */
export const APARELHO = computador ? 'computador' : 'celular';

/** "Toque" ou "Clique", no começo da frase. */
export const TOQUE = computador ? 'Clique' : 'Toque';

/** Como abrir o menu de um item: "toque e segure" ou "clique com o botão direito". */
export const SEGURAR = computador ? 'clique com o botão direito' : 'toque e segure';

/** Como trocar de canal ou vídeo no player. */
export const TROCAR = computador ? 'use ← → para trocar' : 'deslize ← → para trocar';

/** Como trocar de vídeo numa fila (no computador ← → avançam e voltam 10 s). */
export const TROCAR_VIDEO = computador ? 'N e P para trocar' : 'deslize ← → para trocar';

/** Ícone do aparelho (Ionicons): computador ou celular. */
export const ICONE_APARELHO = computador ? ('desktop' as const) : ('phone-portrait' as const);
export const ICONE_APARELHO_CONTORNO = computador ? ('desktop-outline' as const) : ('phone-portrait-outline' as const);
