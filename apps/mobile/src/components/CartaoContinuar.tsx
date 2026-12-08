import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Pressionavel as Pressable } from './Pressionavel';
import { Continuar, legendaDe, progressoDe, useContinuar } from '../store/continuar';
import { abrirPaginaDoContinuar } from '../navegacao';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { DadosItem, mostrarInfoItem } from './InfoItem';
import { usePreviaAoPassar } from './PreviaFlutuante';
import { LARGURA_LARGO, LARGURA_POSTER, LINHAS_NOME } from '../tamanhos';

type Props = {
  item: Continuar;
  onPress: (item: Continuar) => void;
  /** 'poster' (em pé, 2:3) na Início e na Biblioteca; 'largo' (16:9) onde couber melhor. */
  formato?: 'largo' | 'poster';
  /** Sem ela, o toque longo não oferece "Remover" (ex.: itens vindos do servidor). */
  removivel?: boolean;
};

/** Informações do toque longo e do cartão ao passar o mouse (as mesmas dos pôsteres da Biblioteca). */
function infoContinuar(item: Continuar, onPress: (item: Continuar) => void, removivel: boolean): DadosItem {
  return {
    titulo: item.nome,
    sobretitulo: item.tipo === 'serie' ? [item.rotulo, item.tituloVideo].filter(Boolean).join(' · ') || undefined : undefined,
    imagem: item.poster ?? item.fundo,
    imagemLarga: item.fundo,
    abrirPagina: () => abrirPaginaDoContinuar(item),
    proporcao: item.poster ? 2 / 3 : 16 / 9,
    detalhes: [item.tipo === 'serie' ? 'Série' : 'Filme', item.fonte === 'jellyfin' ? 'Jellyfin' : 'Stremio'],
    progresso: progressoDe(item),
    legendaProgresso: legendaDe(item) || 'Em andamento',
    acoes: [
      { texto: 'Continuar', icone: 'play', destaque: true, acao: () => onPress(item) },
      item.tipo === 'serie'
        ? { texto: 'Episódios', icone: 'list' as const, acao: () => abrirPaginaDoContinuar(item) }
        : { texto: 'Detalhes', icone: 'information-circle-outline' as const, acao: () => abrirPaginaDoContinuar(item) },
      ...(removivel
        ? [{ texto: 'Remover', icone: 'close-circle-outline' as const, acao: () => useContinuar.getState().remover(item.chave) }]
        : []),
    ],
  };
}

/** Série (com o episódio onde parou) ou filme em andamento. */
export const CartaoContinuar = memo(function CartaoContinuar({ item, onPress, formato = 'largo', removivel = true }: Props) {
  useTemaAtual();
  const imagem = formato === 'largo' ? item.fundo ?? item.poster : item.poster ?? item.fundo;
  const progresso = progressoDe(item);
  const legenda = legendaDe(item);
  const previa = usePreviaAoPassar(() => infoContinuar(item, onPress, removivel), () => onPress(item));
  return (
    <Pressable
      {...previa}
      onPress={() => onPress(item)}
      onLongPress={() => mostrarInfoItem(infoContinuar(item, onPress, removivel))}
      delayLongPress={350}
      style={({ pressed }) => [formato === 'largo' ? styles.largo : styles.poster, styles.cartao, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={[item.nome, item.rotulo, item.tituloVideo, legenda].filter(Boolean).join(', ')}
      accessibilityHint="Toque para continuar. Toque e segure para ver as informações."
    >
      <View style={[styles.capa, { aspectRatio: formato === 'largo' ? 16 / 9 : 2 / 3 }]}>
        {imagem ? (
          <Image source={{ uri: imagem }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} recyclingKey={item.chave} />
        ) : (
          <Ionicons name={item.tipo === 'serie' ? 'albums' : 'film'} size={32} color={cores.textoSecundario} />
        )}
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
      <Text style={styles.nome} numberOfLines={formato === 'largo' ? 1 : LINHAS_NOME}>{item.nome}</Text>
      <Text style={styles.detalhe} numberOfLines={1}>
        {item.tipo === 'serie' ? [item.tituloVideo, legenda.replace(`${item.rotulo} · `, '')].filter(Boolean).join(' · ') : legenda}
      </Text>
    </Pressable>
  );
});

const styles = criarEstilos((cores) => ({
  largo: { width: LARGURA_LARGO },
  poster: { width: LARGURA_POSTER },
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
  selo: { position: 'absolute', left: 6, top: 6, backgroundColor: 'rgba(0,0,0,0.75)', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 },
  seloTexto: { color: '#fff', fontSize: 11, fontWeight: '700' },
  barra: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(255,255,255,0.25)' },
  barraCheia: { height: 3, backgroundColor: cores.erro },
  nome: { color: cores.texto, fontSize: 13, fontWeight: '600' },
  detalhe: { color: cores.textoSecundario, fontSize: 11, marginTop: -3 },
}));
