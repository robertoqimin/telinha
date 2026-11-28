import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAgoraPassando } from '../store/epg';
import { useEhFavorito } from '../store/favoritos';
import { abrirMenuCanal } from '../store/menuCanal';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { Channel } from '../types';
import { ChannelLogo } from './ChannelLogo';

type Props = { canal: Channel; onPress: (canal: Channel) => void };

/** Cartão compacto para os carrosséis da aba Início. */
export const ChannelCard = memo(function ChannelCard({ canal, onPress }: Props) {
  useTemaAtual();
  const favorito = useEhFavorito(canal.id);
  const { atual } = useAgoraPassando(canal);
  const abrirMenu = () => abrirMenuCanal(canal, () => onPress(canal));

  return (
    <Pressable
      onPress={() => onPress(canal)}
      onLongPress={abrirMenu}
      delayLongPress={350}
      style={({ pressed }) => [styles.cartao, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={`${canal.nome}${favorito ? ', favorito' : ''}${atual ? `, agora: ${atual.titulo}` : ''}`}
      accessibilityHint="Toque para assistir. Toque e segure para ver informações e favoritar."
      accessibilityActions={[{ name: 'longpress', label: 'Informações do canal' }]}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'longpress' && abrirMenu()}
    >
      <View>
        <ChannelLogo uri={canal.logo} tamanho={72} />
        {favorito ? (
          <View style={styles.estrela}>
            <Ionicons name="star" size={12} color={cores.favorito} />
          </View>
        ) : null}
      </View>
      <Text style={styles.nome} numberOfLines={atual ? 1 : 2}>{canal.nome}</Text>
      {atual ? (
        <Text style={styles.agora} numberOfLines={1}>{atual.titulo}</Text>
      ) : null}
    </Pressable>
  );
});

const styles = criarEstilos((cores) => ({
  cartao: {
    width: 112,
    padding: 10,
    gap: 6,
    alignItems: 'center',
    backgroundColor: cores.superficie,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  estrela: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: cores.superficie,
    borderRadius: 10,
    padding: 3,
  },
  nome: { color: cores.texto, fontSize: 13, fontWeight: '500', textAlign: 'center', minHeight: 17 },
  agora: { color: cores.noAr, fontSize: 11, textAlign: 'center' },
}));
