import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Pressionavel as Pressable } from './Pressionavel';
import { MetaPrevia, proporcaoDoPoster } from '@telinha/core/sources/stremio';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { DadosItem, mostrarInfoItem } from './InfoItem';
import { usePreviaAoPassar } from './PreviaFlutuante';
import { LINHAS_NOME } from '../tamanhos';

type Props = {
  meta: MetaPrevia;
  onPress: (meta: MetaPrevia) => void;
  largura?: number;
  /** 0 a 1, para a faixa "Continuar". */
  progresso?: number;
  legenda?: string;
};

function infoStremio(meta: MetaPrevia, abrir: () => void, progresso?: number, legenda?: string): DadosItem {
  const serie = meta.type === 'series';
  return {
    titulo: meta.name,
    imagem: meta.poster,
    imagemLarga: meta.background,
    proporcao: proporcaoDoPoster(meta.posterShape),
    detalhes: [serie ? 'Série' : meta.type === 'movie' ? 'Filme' : '', meta.releaseInfo ? String(meta.releaseInfo) : '', meta.runtime ?? ''].filter(Boolean),
    nota: meta.imdbRating ? `${meta.imdbRating} no IMDb` : undefined,
    generos: meta.genres,
    descricao: meta.description,
    progresso,
    legendaProgresso: legenda,
    acoes: [{ texto: serie ? 'Ver episódios' : 'Abrir', icone: serie ? 'albums-outline' : 'play', destaque: true, acao: abrir }],
  };
}

/** Capa de um item de catálogo de add-on do Stremio. */
export const PosterStremio = memo(function PosterStremio({ meta, onPress, largura, progresso, legenda }: Props) {
  useTemaAtual();
  const sub = legenda ?? (meta.releaseInfo ? String(meta.releaseInfo) : '');
  const abrir = () => onPress(meta);
  const previa = usePreviaAoPassar(() => infoStremio(meta, abrir, progresso, legenda), abrir);
  return (
    <Pressable
      {...previa}
      onPress={abrir}
      onLongPress={() => mostrarInfoItem(infoStremio(meta, abrir, progresso, legenda))}
      delayLongPress={350}
      accessibilityHint="Toque para abrir. Toque e segure para ver as informações."
      style={({ pressed }) => [largura ? { width: largura } : styles.flexivel, styles.cartao, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={[meta.name, sub].filter(Boolean).join(', ')}
    >
      {/* Nas faixas e grades (largura fixa), todos os pôsteres ficam em pé e do mesmo tamanho. */}
      <View style={[styles.capa, { aspectRatio: largura ? 2 / 3 : proporcaoDoPoster(meta.posterShape) }]}>
        {meta.poster ? (
          <Image source={{ uri: meta.poster }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} recyclingKey={meta.id} />
        ) : (
          <Ionicons name={meta.type === 'series' ? 'albums' : 'film'} size={32} color={cores.textoSecundario} />
        )}
        {progresso ? (
          <View style={styles.barra}>
            <View style={[styles.barraCheia, { width: `${Math.min(1, progresso) * 100}%` }]} />
          </View>
        ) : null}
      </View>
      <Text style={styles.nome} numberOfLines={LINHAS_NOME}>{meta.name}</Text>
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
  barra: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(255,255,255,0.25)' },
  barraCheia: { height: 3, backgroundColor: cores.erro },
  nome: { color: cores.texto, fontSize: 13, fontWeight: '500' },
  detalhe: { color: cores.textoSecundario, fontSize: 11, marginTop: -3 },
}));
