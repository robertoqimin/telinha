import Ionicons from '@expo/vector-icons/Ionicons';
import { Text, View } from 'react-native';
import { cores, criarEstilos, useTemaAtual } from '../theme';

/** Faixa de aviso não bloqueante, ex.: sem internet mas com canais em cache. */
export function AvisoTopo({ texto }: { texto?: string }) {
  useTemaAtual();
  if (!texto) return null;
  return (
    <View style={styles.faixa} accessibilityRole="alert">
      <Ionicons name="cloud-offline-outline" size={16} color={cores.texto} />
      <Text style={styles.texto}>{texto}</Text>
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  faixa: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: cores.avisoFundo,
  },
  texto: { color: cores.texto, fontSize: 13, flex: 1 },
}));
