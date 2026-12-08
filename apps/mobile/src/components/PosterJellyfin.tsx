import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Pressionavel as Pressable } from './Pressionavel';
import { assistirJellyfin } from '../navegacao';
import {
  capaDaSerie,
  imagemLarga,
  ItemJellyfin,
  poster,
  progressoDe,
  rotuloEpisodio,
  ServidorJellyfin,
  ticksParaSegundos,
} from '@telinha/core/sources/jellyfin';
import { DadosItem, mostrarInfoItem } from './InfoItem';
import { usePreviaAoPassar } from './PreviaFlutuante';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { LINHAS_NOME } from '../tamanhos';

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

/** "1h 52min" ou "45 min". */
export function duracaoLegivel(segundos: number) {
  const min = Math.round(segundos / 60);
  if (!min) return '';
  return min >= 60 ? `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}min` : `${min} min`;
}

const TIPO: Partial<Record<string, string>> = { Movie: 'Filme', Series: 'Série', Episode: 'Episódio', Video: 'Vídeo', Season: 'Temporada' };

/** Informações do toque longo: o que dá para saber do item sem abrir outra tela. */
function infoJellyfin(servidor: ServidorJellyfin, item: ItemJellyfin, abrir: () => void): DadosItem {
  const episodio = item.Type === 'Episode';
  const tocavel = item.Type === 'Movie' || item.Type === 'Episode' || item.Type === 'Video';
  const duracao = ticksParaSegundos(item.RunTimeTicks);
  const progresso = progressoDe(item);
  const faltam = duracao * (1 - progresso);
  const acoes: DadosItem['acoes'] = tocavel
    ? [
        { texto: progresso > 0 ? 'Continuar' : 'Assistir', icone: 'play', destaque: true, acao: () => assistirJellyfin(servidor.id, item.Id) },
        { texto: 'Detalhes', icone: 'information-circle-outline', acao: () => router.push({ pathname: '/jellyfin/item', params: { servidor: servidor.id, id: item.Id } }) },
      ]
    : [{ texto: item.Type === 'Series' ? 'Ver episódios' : 'Abrir', icone: 'albums-outline', destaque: true, acao: abrir }];
  return {
    titulo: item.Name,
    sobretitulo: episodio ? [item.SeriesName, rotuloEpisodio(item)].filter(Boolean).join(' · ') : undefined,
    imagem: episodio ? capaDaSerie(servidor, item, 300) : poster(servidor, item, 300),
    imagemLarga: imagemLarga(servidor, item, 640),
    detalhes: [TIPO[item.Type] ?? '', item.ProductionYear ? String(item.ProductionYear) : '', duracaoLegivel(duracao), item.OfficialRating ?? ''].filter(Boolean),
    nota: item.CommunityRating ? item.CommunityRating.toFixed(1) : undefined,
    generos: item.Genres,
    descricao: item.Overview,
    progresso: item.UserData?.Played ? undefined : progresso,
    legendaProgresso: faltam > 60 ? `Faltam ${duracaoLegivel(faltam)}` : 'Quase no fim',
    visto: item.UserData?.Played,
    fonte: servidor.nome,
    acoes,
  };
}

/** Capa de um filme, série ou episódio de um servidor Jellyfin. */
export const PosterJellyfin = memo(function PosterJellyfin({ servidor, item, onPress, formato = 'poster', largura }: Props) {
  useTemaAtual();
  const imagem = formato === 'largo' ? imagemLarga(servidor, item, 480) : poster(servidor, item, 300);
  const progresso = progressoDe(item);
  const sub = legenda(item);
  const visto = item.UserData?.Played;
  const abrir = () => onPress(item);
  const previa = usePreviaAoPassar(() => infoJellyfin(servidor, item, abrir), abrir);

  return (
    <Pressable
      {...previa}
      onPress={abrir}
      onLongPress={() => mostrarInfoItem(infoJellyfin(servidor, item, abrir))}
      delayLongPress={350}
      accessibilityHint="Toque para abrir. Toque e segure para ver as informações."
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
      <Text style={styles.nome} numberOfLines={LINHAS_NOME}>{item.Name}</Text>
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
