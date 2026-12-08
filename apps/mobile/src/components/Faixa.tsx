import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentRef, ReactNode, useRef } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { useSetasDaFaixa } from '../hooks/useSetasDaFaixa';
import { cores, criarEstilos, useTemaAtual } from '../theme';

type Props = {
  titulo: string;
  /** Linha pequena acima do título (ex.: de qual servidor ou add-on vem a faixa). */
  origem?: string;
  total?: number;
  onVerTudo?: () => void;
  children: ReactNode;
};

const computador = Platform.OS === 'web';

/**
 * Título de uma faixa horizontal (Início e Biblioteca), com "Ver tudo" opcional à direita.
 * No computador o título é maior, com uma marca de destaque, e há setas ‹ › para rolar a faixa.
 */
export function Faixa({ titulo, origem, total, onVerTudo, children }: Props) {
  useTemaAtual();
  const faixa = useRef<ComponentRef<typeof View>>(null);
  const setas = useSetasDaFaixa(faixa);
  return (
    <View ref={faixa} style={styles.secao}>
      <View style={styles.cabecalho}>
        <View style={styles.esquerda}>
          {computador ? <View style={styles.marca} /> : null}
          <View style={{ flex: 1 }}>
            {origem ? <Text style={styles.origem} numberOfLines={1}>{origem}</Text> : null}
            <Text style={styles.titulo} numberOfLines={1}>{titulo}</Text>
          </View>
        </View>
        {setas && (setas.voltar || setas.avancar) ? (
          <View style={styles.setas}>
            <Seta lado={-1} ativa={setas.voltar} onPress={() => setas.rolar(-1)} />
            <Seta lado={1} ativa={setas.avancar} onPress={() => setas.rolar(1)} />
          </View>
        ) : null}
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

function Seta({ lado, ativa, onPress }: { lado: 1 | -1; ativa: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!ativa}
      style={(estado) => [
        styles.seta,
        ativa && 'hovered' in estado && estado.hovered === true && styles.setaEmCima,
        !ativa && { opacity: 0.35 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={lado === 1 ? 'Rolar para a direita' : 'Rolar para a esquerda'}
    >
      <Ionicons name={lado === 1 ? 'chevron-forward' : 'chevron-back'} size={18} color={cores.texto} />
    </Pressable>
  );
}

const styles = criarEstilos((cores) => ({
  secao: { gap: computador ? 12 : 10 },
  cabecalho: { flexDirection: 'row', alignItems: computador ? 'center' : 'flex-end', justifyContent: 'space-between', paddingHorizontal: 16, gap: 12 },
  esquerda: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  marca: { width: 4, alignSelf: 'stretch', minHeight: 22, borderRadius: 2, backgroundColor: cores.destaque },
  origem: { color: cores.textoSecundario, fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4 },
  titulo: { color: cores.texto, fontSize: computador ? 22 : 17, fontWeight: computador ? '800' : '700' },
  setas: { flexDirection: 'row', gap: 8 },
  seta: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setaEmCima: { backgroundColor: cores.superficie },
  verTudo: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  verTudoTexto: { color: cores.destaque, fontSize: 14, fontWeight: '600' },
}));
