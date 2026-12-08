import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Text, View } from 'react-native';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { APARELHO } from '../textos';

// Mensagens que avançam com o tempo, para a espera não parecer travada.
const ETAPAS: { aposMs: number; texto: string }[] = [
  { aposMs: 0, texto: 'Carregando seus canais…' },
  { aposMs: 2500, texto: 'Baixando a lista de canais…' },
  { aposMs: 7000, texto: 'Quase lá, a internet está um pouco lenta…' },
  { aposMs: 15000, texto: `Ainda carregando. Confira se o ${APARELHO} está com internet.` },
];

/** Esqueleto da lista enquanto os canais carregam: nunca tela branca, sempre dizendo o que está acontecendo. */
export function SkeletonList({ linhas = 7 }: { linhas?: number }) {
  useTemaAtual();
  const [opacidade] = useState(() => new Animated.Value(0.4));
  const [etapa, setEtapa] = useState(0);

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacidade, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacidade, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ]),
    );
    anim.start();
    const timers = ETAPAS.slice(1).map((e, i) => setTimeout(() => setEtapa(i + 1), e.aposMs));
    return () => {
      anim.stop();
      timers.forEach(clearTimeout);
    };
  }, [opacidade]);

  return (
    <View style={styles.container}>
      <View style={styles.aviso} accessibilityRole="progressbar" accessibilityLiveRegion="polite" accessibilityLabel={ETAPAS[etapa].texto}>
        <ActivityIndicator color={cores.destaque} />
        <View style={{ flex: 1 }}>
          <Text style={styles.titulo}>{ETAPAS[etapa].texto}</Text>
          <Text style={styles.subtitulo}>Na primeira vez pode levar alguns segundos.</Text>
        </View>
      </View>
      {Array.from({ length: linhas }, (_, i) => (
        <Animated.View key={i} style={[styles.linha, { opacity: opacidade }]} importantForAccessibility="no-hide-descendants">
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
  aviso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    marginBottom: 6,
    borderRadius: 12,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  titulo: { color: cores.texto, fontSize: 15, fontWeight: '600' },
  subtitulo: { color: cores.textoSecundario, fontSize: 12, marginTop: 2 },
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
