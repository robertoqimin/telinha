import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import { criarEstilos, useTemaAtual } from '../theme';

/** Esqueleto da lista enquanto os canais carregam: nunca tela branca. */
export function SkeletonList({ linhas = 8 }: { linhas?: number }) {
  useTemaAtual();
  const [opacidade] = useState(() => new Animated.Value(0.4));

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacidade, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacidade, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [opacidade]);

  return (
    <View style={styles.container} accessibilityLabel="Carregando canais">
      {Array.from({ length: linhas }, (_, i) => (
        <Animated.View key={i} style={[styles.linha, { opacity: opacidade }]}>
          <View style={styles.logo} />
          <View style={{ flex: 1, gap: 8 }}>
            <View style={[styles.barra, { width: `${55 + ((i * 17) % 35)}%` }]} />
            <View style={[styles.barra, { width: '30%', height: 10 }]} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  container: { padding: 16, gap: 8 },
  linha: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
    backgroundColor: cores.superficie,
    borderRadius: 12,
  },
  logo: { width: 44, height: 44, borderRadius: 8, backgroundColor: cores.borda },
  barra: { height: 14, borderRadius: 4, backgroundColor: cores.borda },
}));
