import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { memo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Pressionavel as Pressable } from './Pressionavel';
import { useAgoraPassando } from '../store/epg';
import { useEhFavorito, useFavoritos } from '../store/favoritos';
import { abrirMenuCanal } from '../store/menuCanal';
import type { DadosItem } from './InfoItem';
import { usePreviaAoPassar } from './PreviaFlutuante';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { Channel } from '@telinha/core/types';
import type { Programa } from '@telinha/core/sources/xmltv';
import { LARGURA_POSTER, LINHAS_NOME } from '../tamanhos';

type Props = {
  canal: Channel;
  onPress: (canal: Channel) => void;
  /** Largura da coluna numa grade (padrão: LARGURA_POSTER nos carrosséis). */
  largura?: number;
};

const hora = (ms: number) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** O que o cartão de passar o mouse mostra de um canal: logo, programa de agora e o próximo. */
function infoCanal(canal: Channel, favorito: boolean, assistir: () => void, atual?: Programa, proximo?: Programa): DadosItem {
  const agora = Date.now();
  const linhas = [
    atual ? `Agora: ${atual.titulo}` : '',
    proximo ? `Depois, às ${hora(proximo.inicio)}: ${proximo.titulo}` : '',
  ].filter(Boolean);
  return {
    titulo: canal.nome,
    imagem: canal.logo,
    imagemContida: true,
    detalhes: canal.categorias.slice(0, 3),
    descricao: linhas.join('\n') || undefined,
    progresso: atual ? Math.min(1, Math.max(0, (agora - atual.inicio) / (atual.fim - atual.inicio))) : undefined,
    legendaProgresso: atual ? `${hora(atual.inicio)} – ${hora(atual.fim)}` : undefined,
    acoes: [
      { texto: 'Assistir', icone: 'play', destaque: true, acao: assistir },
      {
        texto: favorito ? 'Remover dos favoritos' : 'Favoritar',
        icone: favorito ? 'star' : 'star-outline',
        acao: () => useFavoritos.getState().alternar(canal.id),
      },
    ],
  };
}

/**
 * Cartão dos carrosséis da Início, no mesmo formato dos pôsteres da Biblioteca:
 * capa em pé (2:3) com o logo, nome embaixo e o programa de agora.
 */
export const ChannelCard = memo(function ChannelCard({ canal, onPress, largura }: Props) {
  useTemaAtual();
  const favorito = useEhFavorito(canal.id);
  const { atual, proximo } = useAgoraPassando(canal);
  const [semLogo, setSemLogo] = useState(!canal.logo);
  const assistir = () => onPress(canal);
  const abrirMenu = () => abrirMenuCanal(canal, assistir);
  const previa = usePreviaAoPassar(() => infoCanal(canal, favorito, assistir, atual, proximo), assistir, abrirMenu);

  return (
    <Pressable
      {...previa}
      onPress={assistir}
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
