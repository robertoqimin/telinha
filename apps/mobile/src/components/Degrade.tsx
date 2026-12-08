import { StyleSheet, View } from 'react-native';

// Várias paradas, que é o que deixa o degradê suave (sem "degraus" nem borda visível).
const PARADAS =
  'rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.47) 20%, rgba(0,0,0,0.33) 40%, rgba(0,0,0,0.2) 58%, rgba(0,0,0,0.1) 75%, rgba(0,0,0,0.03) 90%, rgba(0,0,0,0) 100%';

/** Escurece o topo ou a base do player para os controles aparecerem sobre qualquer imagem. */
export function Degrade({ lado }: { lado: 'topo' | 'base' }) {
  return <View style={[styles.degrade, lado === 'topo' ? styles.topo : styles.base]} pointerEvents="none" />;
}

const styles = StyleSheet.create({
  degrade: { position: 'absolute', left: 0, right: 0, height: 180 },
  topo: { top: 0, backgroundImage: `linear-gradient(to bottom, ${PARADAS})` },
  base: { bottom: 0, backgroundImage: `linear-gradient(to top, ${PARADAS})` },
});
