import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { imagemLarga, ItemJellyfin, poster, progressoDe, rotuloEpisodio, ServidorJellyfin } from '../sources/jellyfin';
import { cores, criarEstilos, useTemaAtual } from '../theme';

type Props = {
  servidor: ServidorJellyfin;
  item: ItemJellyfin;
  onPress: (item: ItemJellyfin) => void;
  /** 'poster' (em pé, 2:3) para séries e filmes; 'largo' (16:9) para episódios e "Continuar". */
  formato?: 'poster' | 'largo';
  /** Largura fixa (carrosséis); sem ela, ocupa a coluna da grade. */
  largura?: number;
};

function legenda(i: ItemJellyfin) {
  if (i.Type === 'Episode') return [i.SeriesName, rotuloEpisodio(i)].filter(Boolean).join(' · ');
  if (i.Type === 'Series' && i.UserData?.UnplayedItemCount) return `${i.UserData.UnplayedItemCount} não vistos`;
  return i.ProductionYear ? String(i.ProductionYear) : '';
}

/** Capa de um filme, série ou episódio de um servidor Jellyfin. */
export const PosterJellyfin = memo(function PosterJellyfin({ servidor, item, onPress, formato = 'poster', largura }: Props) {
  useTemaAtual();
  const imagem = formato === 'largo' ? imagemLarga(servidor, item, 480) : poster(servidor, item, 300);
  const progresso = progressoDe(item);
  const sub = legenda(item);
  const visto = item.UserData?.Played;

  return (
    <Pressable
      onPress={() => onPress(item)}
      style={({ pressed }) => [largura ? { width: largura } : styles.flexivel, styles.cartao, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={[item.Name, sub, visto ? 'assistido' : ''].filter(Boolean).join(', ')}
    >
      <View style={[styles.capa, { aspectRatio: formato === 'largo' ? 16 / 9 : 2 / 3 }]}>
        {imagem ? (
          <Image source={{ uri: imagem }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} recyclingKey={item.Id} />
        ) : (
          <Ionicons name={item.Type === 'Series' ? 'albums' : 'film'} size={32} color={cores.textoSecundario} />
        )}
        {visto ? (
          <View style={styles.visto}>
            <Ionicons name="checkmark" size={12} color="#fff" />
          </View>
        ) : null}
        {progresso > 0 && !visto ? (
          <View style={styles.barra}>
            <View style={[styles.barraCheia, { width: `${progresso * 100}%` }]} />
          </View>
        ) : null}
      </View>
      <Text style={styles.nome} numberOfLines={2}>{item.Name}</Text>
      {sub ? <Text style={styles.detalhe} numberOfLines={1}>{sub}</Text> : null}
    </Pressable>
  );
});

const styles = criarEstilos((cores) => ({
  flexivel: { flex: 1 },
  cartao: { gap: 6 },
  capa: {
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: cores.superficie,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  visto: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: cores.noAr,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barra: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(255,255,255,0.25)' },
  barraCheia: { height: 3, backgroundColor: cores.erro },
  nome: { color: cores.texto, fontSize: 13, fontWeight: '500' },
  detalhe: { color: cores.textoSecundario, fontSize: 11, marginTop: -3 },
}));
