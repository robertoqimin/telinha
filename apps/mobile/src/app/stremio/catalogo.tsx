import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';
import { Chips } from '../../components/Chips';
import { EmptyState } from '../../components/EmptyState';
import { PosterStremio } from '../../components/PosterStremio';
import { ESPACO_GRADE, MARGEM_GRADE, useGradePosteres } from '../../hooks/useGradePosteres';
import { abrirMetaStremio } from '../../navegacao';
import { mensagemDe } from '@telinha/core/sources/erro';
import * as st from '@telinha/core/sources/stremio';
import { useAddon } from '../../store/fontes';
import { cores, criarEstilos, useTemaAtual } from '../../theme';

const TODOS = '__todos';

/** Um catálogo inteiro de um add-on, em grade, com gêneros e "carregar mais". */
export default function CatalogoStremio() {
  useTemaAtual();
  const { addon: addonId, tipo, id, nome } = useLocalSearchParams<{ addon: string; tipo: string; id: string; nome: string }>();
  const addon = useAddon(addonId);
  const catalogo = addon?.manifesto.catalogs?.find((c) => c.type === tipo && c.id === id);
  const { colunas, largura } = useGradePosteres();
  const generos = catalogo?.extra?.find((e) => e.name === 'genre')?.options ?? [];

  const [genero, setGenero] = useState(TODOS);
  const [itens, setItens] = useState<st.MetaPrevia[]>([]);
  const [fim, setFim] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string>();
  const pedido = useRef(0);

  const carregar = useCallback(
    async (skip: number) => {
      const c = addon?.manifesto.catalogs?.find((x) => x.type === tipo && x.id === id);
      if (!addon || !c) return;
      const meu = ++pedido.current;
      setCarregando(true);
      setErro(undefined);
      try {
        const novos = await st.catalogo(addon, c, { skip, genre: genero === TODOS ? undefined : genero });
        if (meu !== pedido.current) return;
        setItens((atuais) => {
          if (skip === 0) return novos;
          const vistos = new Set(atuais.map((m) => m.id));
          return [...atuais, ...novos.filter((m) => !vistos.has(m.id))];
        });
        setFim(!st.aceitaPaginacao(c) || novos.length === 0);
      } catch (e) {
        if (meu === pedido.current) setErro(mensagemDe(e));
      } finally {
        if (meu === pedido.current) setCarregando(false);
      }
    },
    [addon, tipo, id, genero],
  );

  useEffect(() => {
    const t = setTimeout(() => carregar(0), 0);
    return () => clearTimeout(t);
  }, [carregar]);

  if (!addon || !catalogo) return <EmptyState icone="extension-puzzle-outline" titulo="Catálogo não encontrado" />;

  return (
    <>
      <Stack.Screen options={{ title: nome || 'Catálogo' }} />
      <FlatList
        data={itens}
        key={`colunas-${colunas}`}
        numColumns={colunas}
        keyExtractor={(m) => m.id}
        columnWrapperStyle={styles.linha}
        contentContainerStyle={styles.container}
        ListHeaderComponent={
          generos.length ? (
            <View style={{ marginHorizontal: -MARGEM_GRADE }}>
              <Chips
                itens={[{ valor: TODOS, rotulo: 'Todos' }, ...generos.map((g) => ({ valor: g, rotulo: g }))]}
                selecionado={genero}
                onSelecionar={setGenero}
              />
            </View>
          ) : undefined
        }
        renderItem={({ item }) => (
          <PosterStremio meta={item} onPress={(m) => abrirMetaStremio(addon.id, m)} largura={largura} />
        )}
        onEndReachedThreshold={0.6}
        onEndReached={() => {
          if (!carregando && !fim && itens.length) carregar(itens.length);
        }}
        ListFooterComponent={carregando ? <ActivityIndicator style={{ marginVertical: 16 }} color={cores.destaque} /> : undefined}
        ListEmptyComponent={
          carregando ? undefined : (
            <EmptyState
              icone={erro ? 'cloud-offline-outline' : 'film-outline'}
              titulo={erro ? 'Não consegui carregar' : 'Catálogo vazio'}
              texto={erro}
              acao={erro ? { rotulo: 'Tentar de novo', onPress: () => carregar(0) } : undefined}
            />
          )
        }
      />
    </>
  );
}

const styles = criarEstilos(() => ({
  container: { padding: MARGEM_GRADE, gap: 16 },
  linha: { gap: ESPACO_GRADE },
}));
