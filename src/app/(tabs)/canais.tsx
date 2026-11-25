import Ionicons from '@expo/vector-icons/Ionicons';
import { FlashList } from '@shopify/flash-list';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AvisoTopo } from '../../components/AvisoTopo';
import { ChannelRow } from '../../components/ChannelRow';
import { EmptyState } from '../../components/EmptyState';
import { GroupChips } from '../../components/GroupChips';
import { SkeletonList } from '../../components/SkeletonList';
import { normalizar, useCanais, useCategorias } from '../../hooks/useCanais';
import { abrirCanal } from '../../navegacao';
import { usePlaylists } from '../../store/playlists';
import { cores } from '../../theme';
import { Channel } from '../../types';

export default function Canais() {
  const canais = useCanais();
  const categorias = useCategorias(canais);
  const carregando = usePlaylists((s) => s.carregando);
  const iniciado = usePlaylists((s) => s.iniciado);
  const erro = usePlaylists((s) => s.erro);
  const aviso = usePlaylists((s) => s.aviso);
  const atualizarTodas = usePlaylists((s) => s.atualizarTodas);

  const [busca, setBusca] = useState('');
  const [categoria, setCategoria] = useState<string | null>(null);

  const filtrados = useMemo(() => {
    const termo = normalizar(busca);
    return canais.filter(
      (c) => (!categoria || c.categorias.includes(categoria)) && (!termo || normalizar(c.nome).includes(termo)),
    );
  }, [canais, busca, categoria]);

  const abrir = useCallback((canal: Channel) => abrirCanal(canal, filtrados), [filtrados]);

  // Primeira carga: esqueleto. Erro sem cache: tela de erro com "tentar de novo".
  if (!canais.length && (carregando || !iniciado)) return <SkeletonList />;
  if (!canais.length && erro) {
    return (
      <EmptyState
        icone="cloud-offline-outline"
        titulo="Não consegui carregar os canais"
        texto={erro}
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
          placeholder={`Buscar entre ${canais.length} canais`}
          placeholderTextColor={cores.textoSecundario}
          style={styles.input}
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
        {busca ? (
          <Pressable onPress={() => setBusca('')} hitSlop={10} accessibilityLabel="Limpar busca">
            <Ionicons name="close-circle" size={18} color={cores.textoSecundario} />
          </Pressable>
        ) : null}
      </View>
      <GroupChips categorias={categorias} selecionada={categoria} onSelecionar={setCategoria} />
      <AvisoTopo texto={aviso} />
      <Text style={styles.contagem}>
        {filtrados.length} {filtrados.length === 1 ? 'canal' : 'canais'}
      </Text>
      <FlashList
        data={filtrados}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <ChannelRow canal={item} onPress={abrir} />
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
            texto="Tente outro nome ou outra categoria."
            acao={{
              rotulo: 'Limpar filtros',
              onPress: () => {
                setBusca('');
                setCategoria(null);
              },
            }}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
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
  contagem: { color: cores.textoSecundario, fontSize: 12, marginHorizontal: 16, marginTop: 8, marginBottom: 4 },
  item: { paddingHorizontal: 16, paddingVertical: 4 },
});
