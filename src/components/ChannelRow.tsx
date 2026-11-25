import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cores } from '../theme';
import { Channel } from '../types';
import { ChannelLogo } from './ChannelLogo';

type Props = { canal: Channel; onPress: (canal: Channel) => void };

export const ChannelRow = memo(function ChannelRow({ canal, onPress }: Props) {
  return (
    <Pressable
      onPress={() => onPress(canal)}
      style={({ pressed }) => [styles.linha, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={`Assistir ${canal.nome}`}
    >
      <ChannelLogo uri={canal.logo} />
      <View style={{ flex: 1 }}>
        <Text style={styles.nome} numberOfLines={1}>{canal.nome}</Text>
        <Text style={styles.grupo} numberOfLines={1}>{canal.categorias.join(' · ')}</Text>
      </View>
      <Ionicons name="play-circle" size={28} color={cores.destaque} />
    </Pressable>
  );
});

export const ALTURA_LINHA = 68;

const styles = StyleSheet.create({
  linha: {
    height: ALTURA_LINHA - 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
    backgroundColor: cores.superficie,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  nome: { color: cores.texto, fontSize: 16, fontWeight: '600' },
  grupo: { color: cores.textoSecundario, fontSize: 13, marginTop: 2 },
});
