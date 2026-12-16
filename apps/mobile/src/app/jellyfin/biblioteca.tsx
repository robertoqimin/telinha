import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, TextInput, View } from 'react-native';
import { EmptyState } from '../../components/EmptyState';
import { PosterJellyfin } from '../../components/PosterJellyfin';
import { ESPACO_GRADE, MARGEM_GRADE, useGradePosteres } from '../../hooks/useGradePosteres';
import { abrirItemJellyfin } from '../../navegacao';
import * as jf from '@telinha/core/sources/jellyfin';
import { useFontes, useServidor } from '../../store/fontes';
import { cores, criarEstilos, useTemaAtual } from '../../theme';

const POR_PAGINA = 60;

/** Todos os itens de uma biblioteca do Jellyfin, em grade, com busca. */
export default function BibliotecaJellyfin() {
  useTemaAtual();
  const { servidor: servidorId, id, nome, tipo } = useLocalSearchParams<{ servidor: string; id: string; nome: string; tipo: string }>();
  const servidor = useServidor(servidorId);
  const deviceId = useFontes((s) => s.deviceId);
  const { colunas, largura } = useGradePosteres();

  const [busca, setBusca] = useState('');
  const [itens, setItens] = useState<jf.ItemJellyfin[]>([]);
  const [total, setTotal] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string>();
  const pedido = useRef(0);

  const carregar = useCallback(
    async (inicio: number, termo: string) => {
      if (!servidor) return;
      const meu = ++pedido.current;
      setCarregando(true);
      setErro(undefined);
      try {
        const r = await jf.itensDaBiblioteca(
          servidor,
          deviceId,
          { Id: id, CollectionType: tipo || undefined },
          { inicio, limite: POR_PAGINA, busca: termo.trim() || undefined },
        );
        if (meu !== pedido.current) return;
        setTotal(r.TotalRecordCount);
        setItens((atuais) => (inicio === 0 ? r.Items : [...atuais, ...r.Items]));
      } catch (e) {
        if (meu === pedido.current) setErro(e instanceof jf.ErroJellyfin ? e.message : 'Algo deu errado.');
      } finally {
        if (meu === pedido.current) setCarregando(false);
      }
    },
    [servidor, deviceId, id, tipo],
  );

  // Busca espera a pessoa parar de digitar.
  useEffect(() => {
    const t = setTimeout(() => carregar(0, busca), busca ? 350 : 0);
    return () => clearTimeout(t);
  }, [busca, carregar]);

  if (!servidor) return <EmptyState icone="server-outline" titulo="Servidor não encontrado" />;

  return (
    <>
      <Stack.Screen options={{ title: nome || 'Biblioteca' }} />
      <FlatList
        data={itens}
        key={`colunas-${colunas}`}
        numColumns={colunas}
        keyExtractor={(i) => i.Id}
        columnWrapperStyle={styles.linha}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.busca}>
            <Ionicons name="search" size={18} color={cores.textoSecundario} />
            <TextInput
              value={busca}
              onChangeText={setBusca}
              placeholder={`Buscar em ${nome || 'biblioteca'}`}
              placeholderTextColor={cores.textoSecundario}
              style={styles.buscaTexto}
              autoCorrect={false}
              returnKeyType="search"
              clearButtonMode="while-editing"
            />
          </View>
        }
        renderItem={({ item }) => (
          <PosterJellyfin servidor={servidor} item={item} onPress={(x) => abrirItemJellyfin(servidor.id, x)} largura={largura} />
        )}
        onEndReachedThreshold={0.6}
        onEndReached={() => {
          if (!carregando && itens.length < total) carregar(itens.length, busca);
        }}
        ListFooterComponent={carregando ? <ActivityIndicator style={{ marginVertical: 16 }} color={cores.destaque} /> : undefined}
        ListEmptyComponent={
          carregando ? undefined : (
            <EmptyState
              icone={erro ? 'cloud-offline-outline' : 'search'}
              titulo={erro ? 'Não consegui carregar' : busca ? 'Nada encontrado' : 'Biblioteca vazia'}
              texto={erro}
              acao={erro ? { rotulo: 'Tentar de novo', onPress: () => carregar(0, busca) } : undefined}
            />
          )
        }
      />
    </>
  );
}

const styles = criarEstilos((cores) => ({
  container: { padding: MARGEM_GRADE, gap: 16 },
  linha: { gap: ESPACO_GRADE },
  busca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  buscaTexto: { flex: 1, color: cores.texto, fontSize: 16, paddingVertical: 10 },
}));
