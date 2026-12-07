import { View } from 'react-native';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { StatusCanal } from '@telinha/core/types';

// Lida na hora do desenho, para seguir o tema atual.
const cor = (status: StatusCanal) =>
  status === 'no-ar' ? cores.noAr : status === 'fora-do-ar' ? cores.erro : cores.textoSecundario;

const ROTULO: Record<StatusCanal, string> = {
  'no-ar': 'No ar',
  'fora-do-ar': 'Fora do ar',
  desconhecido: 'Verificando',
};

/** Bolinha de status: verde no ar, vermelha fora do ar, cinza ainda não verificado. */
export function StatusDot({ status }: { status: StatusCanal }) {
  useTemaAtual();
  return (
    <View
      style={[styles.dot, { backgroundColor: cor(status) }]}
      accessibilityLabel={ROTULO[status]}
    />
  );
}

const styles = criarEstilos((cores) => ({
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: cores.superficie },
}));
