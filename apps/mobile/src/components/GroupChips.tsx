import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { cores, criarEstilos, useTemaAtual } from '../theme';

type Props = {
  categorias: { nome: string; total: number }[];
  selecionada: string | null;
  onSelecionar: (nome: string | null) => void;
  /** Rótulo a exibir para cada valor (ex.: id da lista → nome da lista). */
  rotulos?: Record<string, string>;
  rotuloTodos?: string;
  icone?: ComponentProps<typeof Ionicons>['name'];
};

export function GroupChips({ categorias, selecionada, onSelecionar, rotulos, rotuloTodos = 'Todos', icone }: Props) {
  useTemaAtual();
  const itens = [
    { valor: null as string | null, rotulo: rotuloTodos },
    ...categorias.map((c) => ({ valor: c.nome, rotulo: rotulos?.[c.nome] ?? c.nome })),
  ];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // Sem isso a faixa cresce na vertical quando sobra espaço (ex.: celular deitado).
      style={styles.faixa}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {itens.map((item) => {
        const ativo = item.valor === selecionada;
        return (
          <Pressable
            key={item.valor ?? '__todos'}
            onPress={() => onSelecionar(item.valor)}
            style={[styles.chip, ativo && styles.chipAtivo]}
            accessibilityRole="button"
            accessibilityState={{ selected: ativo }}
          >
            {icone ? <Ionicons name={icone} size={14} color={ativo ? '#fff' : cores.textoSecundario} /> : null}
            <Text style={[styles.texto, ativo && styles.textoAtivo]}>{item.rotulo}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = criarEstilos((cores) => ({
  faixa: { flexGrow: 0, flexShrink: 0 },
  container: { paddingHorizontal: 16, gap: 8, paddingVertical: 4, alignItems: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
}));
