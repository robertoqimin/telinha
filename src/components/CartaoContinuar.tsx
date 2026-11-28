import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Continuar, legendaDe, progressoDe, useContinuar } from '../store/continuar';
import { cores, criarEstilos, useTemaAtual } from '../theme';

type Props = {
  item: Continuar;
  onPress: (item: Continuar) => void;
  /** 'poster' (em pé, 2:3) na Início e na Biblioteca; 'largo' (16:9) onde couber melhor. */
  formato?: 'largo' | 'poster';
  /** Sem ela, o toque longo não oferece "Remover" (ex.: itens vindos do servidor). */
  removivel?: boolean;
};

function perguntarRemocao(item: Continuar) {
  const remover = () => useContinuar.getState().remover(item.chave);
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      { title: item.nome, options: ['Remover de Continuar assistindo', 'Cancelar'], destructiveButtonIndex: 0, cancelButtonIndex: 1 },
      (i) => i === 0 && remover(),
    );
  } else {
    Alert.alert(item.nome, undefined, [
      { text: 'Remover de Continuar assistindo', style: 'destructive', onPress: remover },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  }
}

/** Série (com o episódio onde parou) ou filme em andamento. */
export const CartaoContinuar = memo(function CartaoContinuar({ item, onPress, formato = 'largo', removivel = true }: Props) {
  useTemaAtual();
  const imagem = formato === 'largo' ? item.fundo ?? item.poster : item.poster ?? item.fundo;
  const progresso = progressoDe(item);
  const legenda = legendaDe(item);
  return (
    <Pressable
      onPress={() => onPress(item)}
      onLongPress={removivel ? () => perguntarRemocao(item) : undefined}
      delayLongPress={350}
      style={({ pressed }) => [formato === 'largo' ? styles.largo : styles.poster, styles.cartao, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={[item.nome, item.rotulo, item.tituloVideo, legenda].filter(Boolean).join(', ')}
      accessibilityHint={removivel ? 'Toque para continuar. Toque e segure para remover da lista.' : 'Toque para continuar.'}
    >
      <View style={[styles.capa, { aspectRatio: formato === 'largo' ? 16 / 9 : 2 / 3 }]}>
        {imagem ? (
          <Image source={{ uri: imagem }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} recyclingKey={item.chave} />
        ) : (
          <Ionicons name={item.tipo === 'serie' ? 'albums' : 'film'} size={32} color={cores.textoSecundario} />
        )}
        <View style={styles.play}>
          <Ionicons name="play" size={16} color="#fff" style={{ marginLeft: 2 }} />
        </View>
        {item.rotulo ? (
          <View style={styles.selo}>
            <Text style={styles.seloTexto}>{item.rotulo}</Text>
          </View>
        ) : null}
        {progresso > 0 ? (
          <View style={styles.barra}>
            <View style={[styles.barraCheia, { width: `${progresso * 100}%` }]} />
          </View>
        ) : null}
      </View>
      <Text style={styles.nome} numberOfLines={formato === 'largo' ? 1 : 2}>{item.nome}</Text>
      <Text style={styles.detalhe} numberOfLines={1}>
        {item.tipo === 'serie' ? [item.tituloVideo, legenda.replace(`${item.rotulo} · `, '')].filter(Boolean).join(' · ') : legenda}
      </Text>
    </Pressable>
  );
});

const styles = criarEstilos((cores) => ({
  largo: { width: 168 },
  poster: { width: 116 },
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
  play: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selo: { position: 'absolute', left: 6, top: 6, backgroundColor: 'rgba(0,0,0,0.75)', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 },
  seloTexto: { color: '#fff', fontSize: 11, fontWeight: '700' },
  barra: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(255,255,255,0.25)' },
  barraCheia: { height: 3, backgroundColor: cores.erro },
  nome: { color: cores.texto, fontSize: 13, fontWeight: '600' },
  detalhe: { color: cores.textoSecundario, fontSize: 11, marginTop: -3 },
}));
