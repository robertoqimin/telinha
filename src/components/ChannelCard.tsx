import { memo } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { cores } from '../theme';
import { Channel } from '../types';
import { ChannelLogo } from './ChannelLogo';

type Props = { canal: Channel; onPress: (canal: Channel) => void };

/** Cartão compacto para os carrosséis da aba Início. */
export const ChannelCard = memo(function ChannelCard({ canal, onPress }: Props) {
  return (
    <Pressable
      onPress={() => onPress(canal)}
      style={({ pressed }) => [styles.cartao, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={`Assistir ${canal.nome}`}
    >
      <ChannelLogo uri={canal.logo} tamanho={72} />
      <Text style={styles.nome} numberOfLines={2}>{canal.nome}</Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  cartao: {
    width: 112,
    padding: 10,
    gap: 8,
    alignItems: 'center',
    backgroundColor: cores.superficie,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  nome: { color: cores.texto, fontSize: 13, fontWeight: '500', textAlign: 'center', minHeight: 34 },
});
