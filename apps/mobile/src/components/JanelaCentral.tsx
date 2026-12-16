// Telas de adicionar (lista, servidor, add-on), de escolher link e de gerenciar listas e add-ons:
// no celular são uma tela com cabeçalho, como sempre.
// No computador (janela larga) viram uma janela no meio da tela, por cima do app, como os menus,
// com título, botão de fechar e Esc para sair.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { type ReactNode, useCallback } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { useFolhaCentral } from './folhaCentral';

/** Largura da janela no computador: cabe um formulário confortável sem esticar os campos. */
const LARGURA = 560;

/**
 * Opções do Stack para uma tela que usa <JanelaCentral>. No computador a tela fica transparente
 * (o app continua visível por baixo) e sem cabeçalho, que a própria janela desenha.
 */
export function opcoesDaJanela(central: boolean, titulo: string) {
  return central
    ? ({
        title: titulo,
        headerShown: false,
        presentation: 'transparentModal',
        animation: 'fade',
        contentStyle: { backgroundColor: 'transparent' },
      } as const)
    : ({ title: titulo, presentation: 'modal' } as const);
}

function fechar() {
  if (router.canGoBack()) router.back();
}

type Props = {
  titulo: string;
  children: ReactNode;
  /** Botões extras no cabeçalho da janela, antes do fechar (só no computador). */
  acoes?: ReactNode;
};

export function JanelaCentral({ titulo, children, acoes }: Props) {
  useTemaAtual();
  const central = useFolhaCentral();
  const { height } = useWindowDimensions();

  // Só a janela em foco (a de cima) atende o Esc: com "Adicionar lista" aberta sobre "Minhas
  // listas", um Esc fecha só a de cima.
  useFocusEffect(
    useCallback(() => {
      if (!central || Platform.OS !== 'web') return;
      const aoTeclar = (e: KeyboardEvent) => {
        if (e.key === 'Escape') fechar();
      };
      window.addEventListener('keydown', aoTeclar);
      return () => window.removeEventListener('keydown', aoTeclar);
    }, [central]),
  );

  if (!central) return <>{children}</>;

  return (
    <View style={styles.fundo}>
      <Pressable style={StyleSheet.absoluteFill} onPress={fechar} accessibilityLabel="Fechar" />
      <View style={[styles.janela, { maxHeight: height - 64 }]} accessibilityViewIsModal accessibilityRole="none">
        <View style={styles.cabecalho}>
          <Text style={styles.titulo} numberOfLines={1} accessibilityRole="header">
            {titulo}
          </Text>
          {acoes}
          <Pressable
            onPress={fechar}
            hitSlop={8}
            style={({ hovered, pressed }) => [styles.fechar, (hovered || pressed) && { backgroundColor: cores.superficie }]}
            accessibilityRole="button"
            accessibilityLabel="Fechar"
          >
            <Ionicons name="close" size={22} color={cores.textoSecundario} />
          </Pressable>
        </View>
        <View style={styles.conteudo}>{children}</View>
      </View>
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  fundo: { flex: 1, backgroundColor: cores.veu, justifyContent: 'center', alignItems: 'center', padding: 32 },
  janela: {
    width: '100%',
    maxWidth: LARGURA,
    borderRadius: 16,
    overflow: 'hidden',
    // O fundo do app (e não a superfície), para os campos e botões secundários se destacarem.
    backgroundColor: cores.fundo,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 20,
    paddingRight: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: cores.borda,
  },
  titulo: { flex: 1, color: cores.texto, fontSize: 18, fontWeight: '700' },
  fechar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  conteudo: { flexShrink: 1 },
}));
