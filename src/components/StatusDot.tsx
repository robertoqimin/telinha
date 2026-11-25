import { StyleSheet, View } from 'react-native';
import { cores } from '../theme';
import { StatusCanal } from '../types';

const COR: Record<StatusCanal, string> = {
  'no-ar': cores.noAr,
  'fora-do-ar': cores.erro,
  desconhecido: cores.textoSecundario,
};

const ROTULO: Record<StatusCanal, string> = {
  'no-ar': 'No ar',
  'fora-do-ar': 'Fora do ar',
  desconhecido: 'Verificando',
};

/** Bolinha de status: verde no ar, vermelha fora do ar, cinza ainda não verificado. */
export function StatusDot({ status }: { status: StatusCanal }) {
  return (
    <View
      style={[styles.dot, { backgroundColor: COR[status] }]}
      accessibilityLabel={ROTULO[status]}
    />
  );
}

const styles = StyleSheet.create({
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: cores.superficie },
});
