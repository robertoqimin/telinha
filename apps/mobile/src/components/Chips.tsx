import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentProps } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { Pressionavel as Pressable } from './Pressionavel';
import { cores, criarEstilos, useTemaAtual } from '../theme';

export type Chip = {
  valor: string;
  rotulo: string;
  icone?: ComponentProps<typeof Ionicons>['name'];
  /** Chip de ação (ex.: "+ Adicionar"): borda tracejada, nunca fica selecionado. */
  acao?: boolean;
};

type Props = {
  itens: Chip[];
  selecionado: string | null;
  onSelecionar: (valor: string) => void;
  onSegurar?: (valor: string) => void;
};

/** Faixa de chips rolável na horizontal, sem o "Todos" do GroupChips. */
export function Chips({ itens, selecionado, onSelecionar, onSegurar }: Props) {
  useTemaAtual();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.faixa}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {itens.map((item) => {
        const ativo = !item.acao && item.valor === selecionado;
        const cor = ativo ? '#fff' : item.acao ? cores.destaque : cores.textoSecundario;
        return (
          <Pressable
            key={item.valor}
            onPress={() => onSelecionar(item.valor)}
            onLongPress={onSegurar && !item.acao ? () => onSegurar(item.valor) : undefined}
            delayLongPress={350}
            style={[styles.chip, ativo && styles.chipAtivo, item.acao && styles.chipAcao]}
            accessibilityRole="button"
            accessibilityState={{ selected: ativo }}
          >
            {item.icone ? <Ionicons name={item.icone} size={14} color={cor} /> : null}
            <Text style={[styles.texto, { color: cor }]} numberOfLines={1}>{item.rotulo}</Text>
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
    maxWidth: 220,
    backgroundColor: cores.superficie,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  chipAtivo: { backgroundColor: cores.destaque, borderColor: cores.destaque },
  chipAcao: { backgroundColor: 'transparent', borderStyle: 'dashed', borderWidth: 1, borderColor: cores.destaque },
  texto: { fontSize: 14, fontWeight: '500' },
}));
