import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { memo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Pressionavel as Pressable } from './Pressionavel';
import { useAgoraPassando } from '../store/epg';
import { useEhFavorito } from '../store/favoritos';
import { abrirMenuCanal } from '../store/menuCanal';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { Channel } from '@telinha/core/types';
import { LARGURA_POSTER, LINHAS_NOME } from '../tamanhos';

type Props = {
  canal: Channel;
  onPress: (canal: Channel) => void;
  /** Largura da coluna numa grade (padrão: LARGURA_POSTER nos carrosséis). */
  largura?: number;
};

/**
 * Cartão dos carrosséis da Início, no mesmo formato dos pôsteres da Biblioteca:
 * capa em pé (2:3) com o logo, nome embaixo e o programa de agora.
 */
export const ChannelCard = memo(function ChannelCard({ canal, onPress, largura }: Props) {
  useTemaAtual();
  const favorito = useEhFavorito(canal.id);
  const { atual } = useAgoraPassando(canal);
  const [semLogo, setSemLogo] = useState(!canal.logo);
  const abrirMenu = () => abrirMenuCanal(canal, () => onPress(canal));

  return (
    <Pressable
      onPress={() => onPress(canal)}
      onLongPress={abrirMenu}
      delayLongPress={350}
      style={({ pressed }) => [styles.cartao, largura ? { width: largura } : null, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={`${canal.nome}${favorito ? ', favorito' : ''}${atual ? `, agora: ${atual.titulo}` : ''}`}
      accessibilityHint="Toque para assistir. Toque e segure para ver informações e favoritar."
      accessibilityActions={[{ name: 'longpress', label: 'Informações do canal' }]}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'longpress' && abrirMenu()}
    >
      <View style={styles.capa}>
        {semLogo ? (
          <Ionicons name="tv-outline" size={32} color={cores.textoSecundario} />
        ) : (
          <Image
            source={canal.logo}
            style={styles.logo}
            contentFit="contain"
            cachePolicy="disk"
            recyclingKey={canal.logo}
            transition={150}
            onError={() => setSemLogo(true)}
          />
        )}
        {favorito ? (
          <View style={styles.selo}>
            <Ionicons name="star" size={11} color={cores.favorito} />
          </View>
        ) : null}
      </View>
      <Text style={styles.nome} numberOfLines={LINHAS_NOME}>{canal.nome}</Text>
      <Text style={styles.detalhe} numberOfLines={1}>
        {atual ? (
          <>
            <Text style={{ color: cores.noAr }}>Agora: </Text>
            {atual.titulo}
          </>
        ) : (
          canal.categorias.join(' · ')
        )}
      </Text>
    </Pressable>
  );
});

const styles = criarEstilos((cores) => ({
  cartao: { width: LARGURA_POSTER, gap: 6 },
  capa: {
    aspectRatio: 2 / 3,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: cores.superficie,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: { width: '76%', height: '50%' },
  selo: { position: 'absolute', right: 6, top: 6, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 10, padding: 3 },
  nome: { color: cores.texto, fontSize: 13, fontWeight: '600' },
  detalhe: { color: cores.textoSecundario, fontSize: 11, marginTop: -3 },
}));
