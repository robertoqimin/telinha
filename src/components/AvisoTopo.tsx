import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';
import { cores } from '../theme';

/** Faixa de aviso não bloqueante, ex.: sem internet mas com canais em cache. */
export function AvisoTopo({ texto }: { texto?: string }) {
  if (!texto) return null;
  return (
    <View style={styles.faixa} accessibilityRole="alert">
      <Ionicons name="cloud-offline-outline" size={16} color={cores.texto} />
      <Text style={styles.texto}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  faixa: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#3A2A12',
  },
  texto: { color: cores.texto, fontSize: 13, flex: 1 },
});
