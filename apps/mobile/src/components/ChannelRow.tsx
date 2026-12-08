import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Pressionavel as Pressable } from './Pressionavel';
import { useAgoraPassando, useEpg } from '../store/epg';
import { useEhFavorito } from '../store/favoritos';
import { abrirMenuCanal } from '../store/menuCanal';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { Channel, StatusCanal } from '@telinha/core/types';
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
  useTemaAtual();
  const favorito = useEhFavorito(canal.id);
  const { atual, proximo } = useAgoraPassando(canal);
  const minuto = useEpg((s) => s.minuto);
  // Quanto do programa de agora já passou (barra fina no pé da linha).
  const progresso = atual ? Math.min(1, Math.max(0, (minuto * 60_000 - atual.inicio) / (atual.fim - atual.inicio))) : 0;
  const fora = status === 'fora-do-ar';
  const abrirMenu = () => abrirMenuCanal(canal, () => onPress(canal));

  const detalhe = [lista, ...canal.categorias].filter(Boolean).join(' · ');

  return (
    <Pressable
      onPress={() => onPress(canal)}
      onLongPress={abrirMenu}
      delayLongPress={350}
      style={({ pressed }) => [styles.linha, fora && { opacity: 0.55 }, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={`${canal.nome}${favorito ? ', favorito' : ''}${fora ? ', fora do ar' : ''}${atual ? `, agora: ${atual.titulo}` : ''}`}
      accessibilityHint="Toque para assistir. Toque e segure para ver informações e favoritar."
      accessibilityActions={[{ name: 'longpress', label: 'Informações do canal' }]}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'longpress' && abrirMenu()}
    >
      <View>
        <ChannelLogo uri={canal.logo} />
        <View style={styles.dot}>
          <StatusDot status={status} />
        </View>
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.titulo}>
          <Text style={styles.nome} numberOfLines={1}>{canal.nome}</Text>
          {favorito ? <Ionicons name="star" size={14} color={cores.favorito} /> : null}
        </View>
        {atual ? (
          <Text style={styles.agora} numberOfLines={1}>
            <Text style={styles.agoraRotulo}>Agora: </Text>
            {atual.titulo}
            {/* Aparece quando sobra espaço na linha (celular deitado, tablet). */}
            {proximo ? <Text style={styles.depois}>{`   Depois, ${hora(proximo.inicio)}: ${proximo.titulo}`}</Text> : null}
          </Text>
        ) : (
          <Text style={styles.grupo} numberOfLines={1}>{detalhe}</Text>
        )}
      </View>
      <Ionicons name={fora ? 'alert-circle-outline' : 'play-circle'} size={28} color={fora ? cores.erro : cores.destaque} />
      {progresso > 0 ? (
        <View style={styles.trilho} pointerEvents="none">
          <View style={[styles.trilhoCheio, { width: `${progresso * 100}%` }]} />
        </View>
      ) : null}
    </Pressable>
  );
});

function hora(ms: number) {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const styles = criarEstilos((cores) => ({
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
  titulo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nome: { color: cores.texto, fontSize: 16, fontWeight: '600', flexShrink: 1 },
  grupo: { color: cores.textoSecundario, fontSize: 13, marginTop: 2 },
  agora: { color: cores.texto, fontSize: 13, marginTop: 2 },
  agoraRotulo: { color: cores.noAr, fontWeight: '600' },
  depois: { color: cores.textoSecundario },
  // Começa depois do logo e acaba antes do ícone de play.
  trilho: { position: 'absolute', left: 66, right: 50, bottom: 7, height: 2, borderRadius: 1, backgroundColor: cores.borda, overflow: 'hidden' },
  trilhoCheio: { height: 2, backgroundColor: cores.noAr },
}));
