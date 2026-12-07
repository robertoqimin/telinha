import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAgoraPassando } from '../store/epg';
import { useEhFavorito } from '../store/favoritos';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { Channel } from '@telinha/core/types';
import { ChannelLogo } from './ChannelLogo';

const ALTURA_LINHA = 64;

type Props = {
  canais: Channel[];
  atualId: string;
  onEscolher: (canal: Channel) => void;
  onFechar: () => void;
};

/** Painel do player com os outros canais da fila (deslizar para baixo no vídeo). */
export function ListaCanaisPainel({ canais, atualId, onEscolher, onFechar }: Props) {
  useTemaAtual();
  const indice = Math.max(0, canais.findIndex((c) => c.id === atualId));
  return (
    <View style={styles.painel}>
      <View style={styles.cabecalho}>
        <Ionicons name="tv-outline" size={20} color={cores.destaque} />
        <Text style={styles.titulo}>Trocar de canal</Text>
        <Text style={styles.total}>{canais.length}</Text>
        <Pressable onPress={onFechar} hitSlop={12} accessibilityLabel="Fechar lista de canais" style={{ marginLeft: 'auto' }}>
          <Ionicons name="close-circle" size={28} color={cores.textoSecundario} />
        </Pressable>
      </View>
      <FlatList
        data={canais}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <Linha canal={item} atual={item.id === atualId} onPress={onEscolher} />}
        getItemLayout={(_, i) => ({ length: ALTURA_LINHA, offset: ALTURA_LINHA * i, index: i })}
        // Abre com o canal atual um pouco abaixo do topo, para ver também os anteriores.
        initialScrollIndex={Math.max(0, indice - 1)}
        initialNumToRender={12}
        windowSize={7}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const Linha = memo(function Linha({ canal, atual, onPress }: { canal: Channel; atual: boolean; onPress: (c: Channel) => void }) {
  useTemaAtual();
  const favorito = useEhFavorito(canal.id);
  const { atual: programa } = useAgoraPassando(canal);
  return (
    <Pressable
      onPress={() => onPress(canal)}
      style={({ pressed }) => [styles.linha, atual && styles.linhaAtual, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityState={{ selected: atual }}
      accessibilityLabel={`${canal.nome}${atual ? ', assistindo agora' : ''}${programa ? `, agora: ${programa.titulo}` : ''}`}
    >
      <ChannelLogo uri={canal.logo} tamanho={44} />
      <View style={{ flex: 1 }}>
        <View style={styles.linhaNome}>
          <Text style={[styles.nome, atual && { color: cores.destaque }]} numberOfLines={1}>{canal.nome}</Text>
          {favorito ? <Ionicons name="star" size={13} color={cores.favorito} /> : null}
        </View>
        <Text style={styles.detalhe} numberOfLines={1}>
          {programa ? programa.titulo : canal.categorias.join(' · ')}
        </Text>
      </View>
      {atual ? <Ionicons name="volume-high" size={20} color={cores.destaque} /> : null}
    </Pressable>
  );
});

const styles = criarEstilos((cores) => ({
  painel: { flex: 1, backgroundColor: cores.superficie },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: cores.borda,
  },
  titulo: { color: cores.texto, fontSize: 17, fontWeight: '700' },
  total: { color: cores.textoSecundario, fontSize: 13 },
  linha: { height: ALTURA_LINHA, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  linhaAtual: { backgroundColor: cores.fundo },
  linhaNome: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  nome: { color: cores.texto, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  detalhe: { color: cores.textoSecundario, fontSize: 12, marginTop: 2 },
}));
