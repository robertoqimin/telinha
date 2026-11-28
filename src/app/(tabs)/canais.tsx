import Ionicons from '@expo/vector-icons/Ionicons';
import { FlashList } from '@shopify/flash-list';
import { useCallback, useMemo, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AvisoTopo } from '../../components/AvisoTopo';
import { ChannelRow } from '../../components/ChannelRow';
import { EmptyState } from '../../components/EmptyState';
import { GroupChips } from '../../components/GroupChips';
import { ProgressoCarregamento } from '../../components/ProgressoCarregamento';
import { SkeletonList } from '../../components/SkeletonList';
import { nomeParaBusca, normalizar, useCanais, useCanaisVisiveis, useCategorias } from '../../hooks/useCanais';
import { abrirCanal } from '../../navegacao';
import { usePlaylists } from '../../store/playlists';
import { statusDe, useStatus } from '../../store/status';
import { cores, criarEstilos, useTemaAtual } from '../../theme';
import { Channel } from '../../types';

export default function Canais() {
  useTemaAtual();
  const todos = useCanais();
  const playlists = usePlaylists((s) => s.playlists);
  const carregando = usePlaylists((s) => s.carregando);
  const iniciado = usePlaylists((s) => s.iniciado);
  const erro = usePlaylists((s) => s.erro);
  const aviso = usePlaylists((s) => s.aviso);
  const atualizarTodas = usePlaylists((s) => s.atualizarTodas);

  const registros = useStatus((s) => s.registros);
  const semInternet = useStatus((s) => s.semInternet);
  const mostrarForaDoAr = useStatus((s) => s.mostrarForaDoAr);
  const alternarMostrarForaDoAr = useStatus((s) => s.alternarMostrarForaDoAr);

  const [busca, setBusca] = useState('');
  const [categoria, setCategoria] = useState<string | null>(null);
  // "Ver tudo" de uma faixa da Início abre esta aba já filtrada pela categoria.
  const { categoria: categoriaPedida } = useLocalSearchParams<{ categoria?: string }>();
  const [pedidaAplicada, setPedidaAplicada] = useState<string | undefined>();
  if (categoriaPedida && categoriaPedida !== pedidaAplicada) {
    setPedidaAplicada(categoriaPedida);
    setCategoria(categoriaPedida);
    setBusca('');
  }
  const [listaId, setListaId] = useState<string | null>(null);

  const ativas = useMemo(() => playlists.filter((p) => p.ativa), [playlists]);
  const nomeDaLista = useMemo(() => Object.fromEntries(playlists.map((p) => [p.id, p.nome])), [playlists]);
  const listaValida = listaId && ativas.some((p) => p.id === listaId) ? listaId : null;

  const visiveis = useCanaisVisiveis(listaValida);
  const categorias = useCategorias(visiveis);
  const foraDoAr = useMemo(() => todos.filter((c) => registros[c.id]?.s === 'fora-do-ar').length, [todos, registros]);

  const filtrados = useMemo(() => {
    const termo = normalizar(busca);
    return visiveis.filter(
      (c) => (!categoria || c.categorias.includes(categoria)) && (!termo || nomeParaBusca(c).includes(termo)),
    );
  }, [visiveis, busca, categoria]);

  const abrir = useCallback((canal: Channel) => abrirCanal(canal, filtrados), [filtrados]);
  const variasListas = ativas.length > 1;

  // Primeira carga: esqueleto. Erro sem cache: tela de erro com "tentar de novo".
  if (!todos.length && (carregando || !iniciado)) return <SkeletonList />;
  if (!todos.length) {
    return (
      <EmptyState
        icone={erro ? 'cloud-offline-outline' : 'tv-outline'}
        titulo={erro ? 'Não consegui carregar os canais' : 'Nenhum canal ainda'}
        texto={erro ?? 'Ative ou adicione uma lista em Ajustes → Minhas listas.'}
        acao={{ rotulo: 'Tentar de novo', onPress: atualizarTodas }}
      />
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.busca}>
        <Ionicons name="search" size={18} color={cores.textoSecundario} />
        <TextInput
          value={busca}
          onChangeText={setBusca}
          placeholder={`Buscar entre ${visiveis.length} canais`}
          placeholderTextColor={cores.textoSecundario}
          style={styles.input}
          autoCorrect={false}
          returnKeyType="search"
        />
        {busca ? (
          <Pressable onPress={() => setBusca('')} hitSlop={10} accessibilityLabel="Limpar busca">
            <Ionicons name="close-circle" size={18} color={cores.textoSecundario} />
          </Pressable>
        ) : null}
      </View>

      {variasListas && (
        <GroupChips
          categorias={ativas.map((p) => ({ nome: p.id, total: p.totalCanais }))}
          rotulos={nomeDaLista}
          rotuloTodos="Todas as listas"
          selecionada={listaValida}
          onSelecionar={setListaId}
          icone="list"
        />
      )}
      <GroupChips categorias={categorias} selecionada={categoria} onSelecionar={setCategoria} />
      <AvisoTopo texto={aviso} />
      <ProgressoCarregamento />

      <View style={styles.resumo}>
        <Text style={styles.contagem}>
          {filtrados.length} {filtrados.length === 1 ? 'canal' : 'canais'}
          {semInternet ? ' · sem internet, verificação pausada' : ''}
        </Text>
        {foraDoAr > 0 && (
          <Pressable onPress={alternarMostrarForaDoAr} hitSlop={8}>
            <Text style={styles.link}>
              {mostrarForaDoAr ? 'Esconder fora do ar' : `Mostrar ${foraDoAr} fora do ar`}
            </Text>
          </Pressable>
        )}
      </View>

      <FlashList
        data={filtrados}
        keyExtractor={(c) => c.id}
        extraData={registros}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <ChannelRow
              canal={item}
              status={statusDe(registros, item.id)}
              lista={variasListas && !listaValida ? nomeDaLista[item.playlistId] : undefined}
              onPress={abrir}
            />
          </View>
        )}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onRefresh={atualizarTodas}
        refreshing={carregando}
        contentContainerStyle={{ paddingBottom: 24 }}
        ListEmptyComponent={
          <EmptyState
            icone="search-outline"
            titulo="Nenhum canal encontrado"
            texto="Tente outro nome, outra categoria ou outra lista."
            acao={{
              rotulo: 'Limpar filtros',
              onPress: () => {
                setBusca('');
                setCategoria(null);
                setListaId(null);
              },
            }}
          />
        }
      />
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  busca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: cores.superficie,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  input: { flex: 1, color: cores.texto, fontSize: 16, paddingVertical: 10 },
  resumo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 4,
  },
  contagem: { color: cores.textoSecundario, fontSize: 12 },
  link: { color: cores.destaque, fontSize: 12, fontWeight: '600' },
  item: { paddingHorizontal: 16, paddingVertical: 4 },
}));
