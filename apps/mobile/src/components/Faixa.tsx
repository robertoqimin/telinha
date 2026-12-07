import Ionicons from '@expo/vector-icons/Ionicons';
import { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { cores, criarEstilos, useTemaAtual } from '../theme';

type Props = {
  titulo: string;
  /** Linha pequena acima do título (ex.: de qual servidor ou add-on vem a faixa). */
  origem?: string;
  total?: number;
  onVerTudo?: () => void;
  children: ReactNode;
};

/** Título de uma faixa horizontal (Início e Biblioteca), com "Ver tudo" opcional à direita. */
export function Faixa({ titulo, origem, total, onVerTudo, children }: Props) {
  useTemaAtual();
  return (
    <View style={styles.secao}>
      <View style={styles.cabecalho}>
        <View style={{ flex: 1 }}>
          {origem ? <Text style={styles.origem} numberOfLines={1}>{origem}</Text> : null}
          <Text style={styles.titulo} numberOfLines={1}>{titulo}</Text>
        </View>
        {onVerTudo ? (
          <Pressable onPress={onVerTudo} hitSlop={10} style={styles.verTudo} accessibilityRole="link">
            <Text style={styles.verTudoTexto}>{total ? `Ver tudo (${total})` : 'Ver tudo'}</Text>
            <Ionicons name="chevron-forward" size={16} color={cores.destaque} />
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  secao: { gap: 10 },
  cabecalho: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 16, gap: 12 },
  origem: { color: cores.textoSecundario, fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4 },
  titulo: { color: cores.texto, fontSize: 17, fontWeight: '700' },
  verTudo: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  verTudoTexto: { color: cores.destaque, fontSize: 14, fontWeight: '600' },
}));
