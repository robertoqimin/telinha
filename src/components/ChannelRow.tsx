import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cores } from '../theme';
import { Channel, StatusCanal } from '../types';
import { ChannelLogo } from './ChannelLogo';
import { StatusDot } from './StatusDot';

type Props = {
  canal: Channel;
  status: StatusCanal;
  /** Nome da lista, mostrado quando há mais de uma lista ativa. */
  lista?: string;
  onPress: (canal: Channel) => void;
};

export const ChannelRow = memo(function ChannelRow({ canal, status, lista, onPress }: Props) {
  const fora = status === 'fora-do-ar';
  return (
    <Pressable
      onPress={() => onPress(canal)}
      style={({ pressed }) => [styles.linha, fora && { opacity: 0.55 }, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={`Assistir ${canal.nome}${fora ? ', fora do ar' : ''}`}
    >
      <View>
        <ChannelLogo uri={canal.logo} />
        <View style={styles.dot}>
          <StatusDot status={status} />
        </View>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.nome} numberOfLines={1}>{canal.nome}</Text>
        <Text style={styles.grupo} numberOfLines={1}>
          {lista ? `${lista} · ` : ''}
          {canal.categorias.join(' · ')}
        </Text>
      </View>
      <Ionicons name={fora ? 'alert-circle-outline' : 'play-circle'} size={28} color={fora ? cores.erro : cores.destaque} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  linha: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
    backgroundColor: cores.superficie,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  dot: { position: 'absolute', right: -3, bottom: -3 },
  nome: { color: cores.texto, fontSize: 16, fontWeight: '600' },
  grupo: { color: cores.textoSecundario, fontSize: 13, marginTop: 2 },
});
