import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { ReactNode, useMemo } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AvisoTopo } from '../../components/AvisoTopo';
import { ChannelCard } from '../../components/ChannelCard';
import { MidiaCard } from '../../components/MidiaCard';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonList } from '../../components/SkeletonList';
import { useCanais, useCanaisVisiveis, useCategorias } from '../../hooks/useCanais';
import { abrirCanal, abrirMidia } from '../../navegacao';
import { useBiblioteca } from '../../store/biblioteca';
import { useFavoritos } from '../../store/favoritos';
import { useHistorico } from '../../store/historico';
import { usePlaylists } from '../../store/playlists';
import { cores, criarEstilos, useTemaAtual } from '../../theme';
import { Channel, Midia } from '../../types';

type ItemContinuar = { tipo: 'canal'; canal: Channel } | { tipo: 'midia'; midia: Midia };

// Categorias mostradas primeiro na Início, se existirem.
const DESTAQUES = ['Notícias', 'Geral', 'Esportes', 'Infantil', 'Filmes', 'Música'];
const POR_CARROSSEL = 12;

export default function Inicio() {
  useTemaAtual();
  const todos = useCanais();
  // Nas categorias, só canais que não estão fora do ar.
  const canais = useCanaisVisiveis(null);
  const categorias = useCategorias(canais);
  const favoritosIds = useFavoritos((s) => s.ids);
  const historico = useHistorico((s) => s.itens);
  const midias = useBiblioteca((s) => s.midias);
  const carregando = usePlaylists((s) => s.carregando);
  const iniciado = usePlaylists((s) => s.iniciado);
  const erro = usePlaylists((s) => s.erro);
  const aviso = usePlaylists((s) => s.aviso);
  const atualizarTodas = usePlaylists((s) => s.atualizarTodas);

  const porId = useMemo(() => new Map(todos.map((c) => [c.id, c])), [todos]);
  const favoritos = useMemo(
    () => favoritosIds.map((id) => porId.get(id)).filter((c): c is Channel => !!c),
    [favoritosIds, porId],
  );
  // Canais e vídeos, do mais recente para o mais antigo.
  const continuar = useMemo(() => {
    const midiaPorId = new Map(midias.map((m) => [m.id, m]));
    const itens: ItemContinuar[] = [];
    for (const i of historico) {
      if (i.tipo === 'canal') {
        const canal = porId.get(i.refId);
        if (canal) itens.push({ tipo: 'canal', canal });
      } else {
        const midia = midiaPorId.get(i.refId);
        if (midia) itens.push({ tipo: 'midia', midia });
      }
    }
    return itens.slice(0, POR_CARROSSEL);
  }, [historico, porId, midias]);
  const canaisContinuar = useMemo(
    () => continuar.flatMap((i) => (i.tipo === 'canal' ? [i.canal] : [])),
    [continuar],
  );

  const secoes = useMemo(() => {
    const nomes = categorias.map((c) => c.nome);
    const ordem = [...DESTAQUES.filter((d) => nomes.includes(d)), ...nomes.filter((n) => !DESTAQUES.includes(n) && n !== 'Outros')];
    return ordem.slice(0, 8).map((nome) => ({
      nome,
      canais: canais.filter((c) => c.categorias.includes(nome)),
    }));
  }, [canais, categorias]);

  if (!todos.length && (carregando || !iniciado)) return <SkeletonList />;
  if (!todos.length) {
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

      {continuar.length > 0 && (
        <View style={styles.secao}>
          <View style={styles.cabecalho}>
            <Ionicons name="time" size={16} color={cores.destaque} />
            <Text style={styles.titulo}>Continue assistindo</Text>
          </View>
          <FlatList
            horizontal
            data={continuar}
            keyExtractor={(i) => (i.tipo === 'canal' ? i.canal.id : i.midia.id)}
            renderItem={({ item }) =>
              item.tipo === 'canal' ? (
                <ChannelCard canal={item.canal} onPress={(c) => abrirCanal(c, canaisContinuar)} />
              ) : (
                <MidiaCard midia={item.midia} onPress={abrirMidia} variante="carrossel" />
              )
            }
            contentContainerStyle={[styles.carrossel, { alignItems: 'flex-start' }]}
            showsHorizontalScrollIndicator={false}
          />
        </View>
      )}

      {favoritos.length > 0 ? (
        <Carrossel titulo="Favoritos" icone="star" canais={favoritos} />
      ) : (
        <View style={styles.dica}>
          <Ionicons name="star-outline" size={22} color={cores.favorito} />
          <Text style={styles.dicaTexto}>Toque e segure um canal para colocar nos favoritos.</Text>
        </View>
      )}

      {secoes.map((secao) => (
        <Carrossel key={secao.nome} titulo={secao.nome} total={secao.canais.length} canais={secao.canais} />
      ))}

      <Pressable style={styles.verTodos} onPress={() => router.navigate('/canais')}>
        <Text style={styles.verTodosTexto}>Ver todos os {canais.length} canais</Text>
        <Ionicons name="arrow-forward" size={18} color={cores.destaque} />
      </Pressable>
    </ScrollView>
  );
}

type CarrosselProps = {
  titulo: string;
  canais: Channel[];
  total?: number;
  icone?: 'time' | 'star';
  acessorio?: ReactNode;
};

function Carrossel({ titulo, canais, total, icone }: CarrosselProps) {
  useTemaAtual();
  return (
    <View style={styles.secao}>
      <View style={styles.cabecalho}>
        {icone ? <Ionicons name={icone} size={16} color={icone === 'star' ? cores.favorito : cores.destaque} /> : null}
        <Text style={styles.titulo}>{titulo}</Text>
        {total !== undefined ? <Text style={styles.total}>{total}</Text> : null}
      </View>
      <FlatList
        horizontal
        data={canais.slice(0, POR_CARROSSEL)}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <ChannelCard canal={item} onPress={(c) => abrirCanal(c, canais)} />}
        contentContainerStyle={styles.carrossel}
        showsHorizontalScrollIndicator={false}
      />
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  container: { paddingVertical: 12, gap: 20 },
  secao: { gap: 10 },
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16 },
  titulo: { color: cores.texto, fontSize: 18, fontWeight: '700' },
  total: { color: cores.textoSecundario, fontSize: 13 },
  carrossel: { paddingHorizontal: 16, gap: 10 },
  dica: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    padding: 14,
    borderRadius: 12,
    backgroundColor: cores.superficie,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  dicaTexto: { color: cores.textoSecundario, flex: 1, fontSize: 14 },
  verTodos: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 16 },
  verTodosTexto: { color: cores.destaque, fontSize: 15, fontWeight: '600' },
}));
