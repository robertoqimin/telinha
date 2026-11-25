import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { cores } from '../theme';

type Props = {
  categorias: { nome: string; total: number }[];
  selecionada: string | null;
  onSelecionar: (nome: string | null) => void;
};

export function GroupChips({ categorias, selecionada, onSelecionar }: Props) {
  const itens = [{ nome: null as string | null, rotulo: 'Todos' }, ...categorias.map((c) => ({ nome: c.nome, rotulo: c.nome }))];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {itens.map((item) => {
        const ativo = item.nome === selecionada;
        return (
          <Pressable
            key={item.rotulo}
            onPress={() => onSelecionar(item.nome)}
            style={[styles.chip, ativo && styles.chipAtivo]}
            accessibilityRole="button"
            accessibilityState={{ selected: ativo }}
          >
            <Text style={[styles.texto, ativo && styles.textoAtivo]}>{item.rotulo}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 16, gap: 8, paddingVertical: 4 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: cores.superficie,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  chipAtivo: { backgroundColor: cores.destaque, borderColor: cores.destaque },
  texto: { color: cores.textoSecundario, fontSize: 14, fontWeight: '500' },
  textoAtivo: { color: '#fff' },
});
