import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Chips } from '../../components/Chips';
import { EmptyState } from '../../components/EmptyState';
import { ListaLinks } from '../../components/ListaLinks';
import { useCarregar } from '../../hooks/useCarregar';
import { abrirLinksStremio } from '../../navegacao';
import * as st from '@telinha/core/sources/stremio';
import { useFontes } from '../../store/fontes';
import { useProgressoStremio } from '../../store/progressoStremio';
import { cores, criarEstilos, useTemaAtual } from '../../theme';

/** Detalhes de um item de add-on: filme mostra os links; série mostra temporadas e episódios. */
export default function ItemStremio() {
  useTemaAtual();
  const { addon, tipo, id } = useLocalSearchParams<{ addon: string; tipo: string; id: string }>();
  const addons = useFontes((s) => s.addons);
  const { dados: meta, carregando, erro, recarregar } = useCarregar(
    () => st.meta(addons, tipo, id, addon),
    [addons, tipo, id, addon],
  );

  if (carregando && !meta) return <ActivityIndicator style={{ flex: 1 }} size="large" color={cores.destaque} />;
  if (erro) return <EmptyState icone="cloud-offline-outline" titulo="Não consegui abrir" texto={erro} acao={{ rotulo: 'Tentar de novo', onPress: recarregar }} />;

  // Sem add-on de detalhes: ainda dá para procurar links pelo id.
  const m: st.Meta = meta ?? { id, type: tipo, name: 'Sem detalhes' };
  const temEpisodios = m.type !== 'movie' && !!m.videos?.length;

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
      <Stack.Screen options={{ title: meta ? m.name : '' }} />
      <Cabecalho meta={m} />
      {!meta ? (
        <Text style={[styles.detalhes, styles.secao]}>
          Nenhum add-on instalado tem os detalhes deste item. Os links ainda podem aparecer abaixo.
        </Text>
      ) : null}
      <View style={styles.secao}>
        {temEpisodios ? (
          <Episodios meta={m} addonId={addon} />
        ) : (
          <ListaLinks
            tipo={m.type}
            videoId={m.id}
            meta={meta}
            contexto={{ videoId: m.id, metaId: m.id, tipo: m.type, addonId: addon, nome: m.name, imagem: m.poster }}
          />
        )}
      </View>
    </ScrollView>
  );
}

function Cabecalho({ meta }: { meta: st.Meta }) {
  const [aberta, setAberta] = useState(false);
  const detalhes = [meta.releaseInfo, meta.runtime, meta.imdbRating ? `★ ${meta.imdbRating}` : undefined].filter(Boolean);
  return (
    <View>
      <View style={styles.fundo}>
        {meta.background ? <Image source={{ uri: meta.background }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : null}
        <View style={styles.fundoVeu} />
      </View>
      <View style={styles.cabecalho}>
        {meta.poster ? (
          <Image source={{ uri: meta.poster }} style={[styles.capa, { aspectRatio: st.proporcaoDoPoster(meta.posterShape) }]} contentFit="cover" />
        ) : null}
        <View style={{ flex: 1, gap: 4, justifyContent: 'flex-end' }}>
          <Text style={styles.titulo} numberOfLines={3}>{meta.name}</Text>
          {detalhes.length ? <Text style={styles.detalhes}>{detalhes.join(' · ')}</Text> : null}
          {meta.genres?.length ? <Text style={styles.detalhes} numberOfLines={1}>{meta.genres.slice(0, 3).join(', ')}</Text> : null}
        </View>
      </View>
      {meta.description ? (
        <Pressable onPress={() => setAberta((v) => !v)} style={styles.secao} accessibilityHint="Toque para ver tudo">
          <Text style={styles.sinopse} numberOfLines={aberta ? undefined : 4}>{meta.description}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Episodios({ meta, addonId }: { meta: st.Meta; addonId: string }) {
  const temporadas = useMemo(() => st.temporadasDe(meta.videos ?? []), [meta.videos]);
  const progresso = useProgressoStremio((s) => s.itens);
  // Começa na temporada do último episódio assistido, ou na primeira.
  const ultimaVista = useMemo(() => {
    const vistos = (meta.videos ?? []).map((v) => progresso[v.id]).filter(Boolean);
    vistos.sort((a, b) => b.atualizadoEm - a.atualizadoEm);
    const v = vistos[0] && meta.videos?.find((x) => x.id === vistos[0].videoId);
    return v ? (v.season ?? 0) : undefined;
  }, [meta.videos, progresso]);
  const [escolhida, setEscolhida] = useState<number | null>(null);
  const numero = escolhida ?? ultimaVista ?? temporadas[0]?.numero ?? 0;
  const atual = temporadas.find((t) => t.numero === numero) ?? temporadas[0];

  return (
    <View style={{ gap: 14 }}>
      {temporadas.length > 1 ? (
        <View style={{ marginHorizontal: -16 }}>
          <Chips
            itens={temporadas.map((t) => ({ valor: String(t.numero), rotulo: t.nome }))}
            selecionado={String(atual?.numero)}
            onSelecionar={(v) => setEscolhida(Number(v))}
          />
        </View>
      ) : null}
      {atual?.videos.map((v) => {
        const p = progresso[v.id];
        const rotulo = st.rotuloVideo(v);
        const imagem = v.thumbnail ?? meta.poster;
        return (
          <Pressable
            key={v.id}
            onPress={() =>
              abrirLinksStremio({ addon: addonId, tipo: meta.type, videoId: v.id, metaId: meta.id, nome: meta.name, rotulo, imagem: meta.poster })
            }
            style={({ pressed }) => [styles.episodio, pressed && { opacity: 0.6 }]}
            accessibilityRole="button"
            accessibilityLabel={`${rotulo} ${st.tituloVideo(v)}`}
          >
            <View style={styles.episodioCapa}>
              {imagem ? <Image source={{ uri: imagem }} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={v.id} /> : null}
              <Ionicons name="play-circle" size={30} color="rgba(255,255,255,0.9)" />
              {p?.duracao && p.posicao ? (
                <View style={styles.barra}>
                  <View style={[styles.barraCheia, { width: `${Math.min(1, p.posicao / p.duracao) * 100}%` }]} />
                </View>
              ) : null}
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.episodioNome} numberOfLines={2}>
                {st.numeroVideo(v) != null ? `${st.numeroVideo(v)}. ` : ''}
                {st.tituloVideo(v)}
              </Text>
              {v.released ? <Text style={styles.detalhes}>{new Date(v.released).toLocaleDateString('pt-BR')}</Text> : null}
              {v.overview || v.description ? (
                <Text style={styles.episodioSinopse} numberOfLines={2}>{v.overview || v.description}</Text>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  fundo: { height: 200, backgroundColor: cores.superficie },
  fundoVeu: { ...StyleSheet.absoluteFill, backgroundColor: cores.fundo, opacity: 0.35 },
  cabecalho: { flexDirection: 'row', gap: 14, paddingHorizontal: 16, marginTop: -70 },
  capa: {
    width: 104,
    borderRadius: 10,
    backgroundColor: cores.superficie,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  titulo: { color: cores.texto, fontSize: 22, fontWeight: '700' },
  detalhes: { color: cores.textoSecundario, fontSize: 13 },
  secao: { paddingHorizontal: 16, paddingTop: 14 },
  sinopse: { color: cores.texto, fontSize: 14, lineHeight: 20 },
  episodio: { flexDirection: 'row', gap: 12 },
  episodioCapa: {
    width: 140,
    aspectRatio: 16 / 9,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: cores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  episodioNome: { color: cores.texto, fontSize: 14, fontWeight: '600' },
  episodioSinopse: { color: cores.textoSecundario, fontSize: 12 },
  barra: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(255,255,255,0.25)' },
  barraCheia: { height: 3, backgroundColor: cores.erro },
}));
