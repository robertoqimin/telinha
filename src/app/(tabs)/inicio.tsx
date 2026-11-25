import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AvisoTopo } from '../../components/AvisoTopo';
import { ChannelCard } from '../../components/ChannelCard';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonList } from '../../components/SkeletonList';
import { useCanaisVisiveis, useCategorias } from '../../hooks/useCanais';
import { abrirCanal } from '../../navegacao';
import { usePlaylists } from '../../store/playlists';
import { cores } from '../../theme';

// Categorias mostradas primeiro na Início, se existirem.
const DESTAQUES = ['Notícias', 'Geral', 'Esportes', 'Infantil', 'Filmes', 'Música'];
const POR_CARROSSEL = 12;

export default function Inicio() {
  // Só canais que não estão fora do ar.
  const canais = useCanaisVisiveis(null);
  const categorias = useCategorias(canais);
  const carregando = usePlaylists((s) => s.carregando);
  const iniciado = usePlaylists((s) => s.iniciado);
  const erro = usePlaylists((s) => s.erro);
  const aviso = usePlaylists((s) => s.aviso);
  const atualizarTodas = usePlaylists((s) => s.atualizarTodas);

  const secoes = useMemo(() => {
    const nomes = categorias.map((c) => c.nome);
    const ordem = [...DESTAQUES.filter((d) => nomes.includes(d)), ...nomes.filter((n) => !DESTAQUES.includes(n) && n !== 'Outros')];
    return ordem.slice(0, 8).map((nome) => ({
      nome,
      canais: canais.filter((c) => c.categorias.includes(nome)),
    }));
  }, [canais, categorias]);

  if (!canais.length && (carregando || !iniciado)) return <SkeletonList />;
  if (!canais.length) {
    return (
      <EmptyState
        icone="tv-outline"
        titulo={erro ? 'Não consegui carregar os canais' : 'Nenhum canal ainda'}
        texto={erro ?? 'Puxe para atualizar ou adicione uma lista em Ajustes.'}
        acao={{ rotulo: 'Tentar de novo', onPress: atualizarTodas }}
      />
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={carregando} onRefresh={atualizarTodas} tintColor={cores.texto} />}
    >
      <AvisoTopo texto={aviso} />
      {secoes.map((secao) => (
        <View key={secao.nome} style={styles.secao}>
          <View style={styles.cabecalho}>
            <Text style={styles.titulo}>{secao.nome}</Text>
            <Text style={styles.total}>{secao.canais.length}</Text>
          </View>
          <FlatList
            horizontal
            data={secao.canais.slice(0, POR_CARROSSEL)}
            keyExtractor={(c) => c.id}
            renderItem={({ item }) => <ChannelCard canal={item} onPress={(c) => abrirCanal(c, secao.canais)} />}
            contentContainerStyle={styles.carrossel}
            showsHorizontalScrollIndicator={false}
          />
        </View>
      ))}
      <Pressable style={styles.verTodos} onPress={() => router.navigate('/canais')}>
        <Text style={styles.verTodosTexto}>Ver todos os {canais.length} canais</Text>
        <Ionicons name="arrow-forward" size={18} color={cores.destaque} />
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: 12, gap: 20 },
  secao: { gap: 10 },
  cabecalho: { flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingHorizontal: 16 },
  titulo: { color: cores.texto, fontSize: 18, fontWeight: '700' },
  total: { color: cores.textoSecundario, fontSize: 13 },
  carrossel: { paddingHorizontal: 16, gap: 10 },
  verTodos: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 16 },
  verTodosTexto: { color: cores.destaque, fontSize: 15, fontWeight: '600' },
});
