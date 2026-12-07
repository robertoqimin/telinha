import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmptyState } from '../../components/EmptyState';
import { Botao } from '../../components/Form';
import { Chips } from '../../components/Chips';
import { PosterJellyfin } from '../../components/PosterJellyfin';
import { useCarregar } from '../../hooks/useCarregar';
import { abrirItemJellyfin, assistirJellyfin } from '../../navegacao';
import * as jf from '@telinha/core/sources/jellyfin';
import { formatarDuracao } from '../../store/biblioteca';
import { useFontes, useServidor } from '../../store/fontes';
import { cores, criarEstilos, useTemaAtual } from '../../theme';

export default function ItemJellyfinScreen() {
  useTemaAtual();
  const { servidor: servidorId, id } = useLocalSearchParams<{ servidor: string; id: string }>();
  const servidor = useServidor(servidorId);
  const deviceId = useFontes((s) => s.deviceId);

  const { dados: item, erro, carregando, recarregar } = useCarregar(
    servidor ? () => jf.item(servidor, deviceId, id) : null,
    [servidor, deviceId, id],
  );

  if (!servidor) {
    return <EmptyState icone="server-outline" titulo="Servidor não encontrado" texto="Ele pode ter sido removido da Biblioteca." />;
  }
  if (!item) {
    return carregando ? (
      <ActivityIndicator style={{ flex: 1 }} size="large" color={cores.destaque} />
    ) : (
      <EmptyState icone="cloud-offline-outline" titulo="Não consegui abrir" texto={erro} acao={{ rotulo: 'Tentar de novo', onPress: recarregar }} />
    );
  }

  return (
    <ScrollView
      contentContainerStyle={{ paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={carregando} onRefresh={recarregar} tintColor={cores.textoSecundario} />}
    >
      <Stack.Screen options={{ title: item.Name }} />
      <Cabecalho servidor={servidor} item={item} />
      {item.Type === 'Series' ? (
        <Serie servidor={servidor} deviceId={deviceId} serie={item} />
      ) : item.Type === 'Movie' || item.Type === 'Video' || item.Type === 'Episode' ? (
        <View style={styles.secao}>
          <BotaoAssistir servidorId={servidor.id} item={item} />
        </View>
      ) : (
        <Colecao servidor={servidor} deviceId={deviceId} pasta={item} />
      )}
    </ScrollView>
  );
}

function Cabecalho({ servidor, item }: { servidor: jf.ServidorJellyfin; item: jf.ItemJellyfin }) {
  const fundo = jf.imagemLarga(servidor, item, 960);
  const capa = jf.poster(servidor, item, 300);
  const detalhes = [
    item.ProductionYear,
    item.OfficialRating,
    item.RunTimeTicks && item.Type !== 'Series' ? formatarDuracao(jf.ticksParaSegundos(item.RunTimeTicks)) : undefined,
    item.CommunityRating ? `★ ${item.CommunityRating.toFixed(1)}` : undefined,
  ].filter(Boolean);

  return (
    <View>
      <View style={styles.fundo}>
        {fundo ? <Image source={{ uri: fundo }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : null}
        <View style={styles.fundoVeu} />
      </View>
      <View style={styles.cabecalho}>
        {capa ? <Image source={{ uri: capa }} style={styles.capa} contentFit="cover" /> : null}
        <View style={{ flex: 1, gap: 4, justifyContent: 'flex-end' }}>
          <Text style={styles.titulo} numberOfLines={3}>{item.Name}</Text>
          {detalhes.length ? <Text style={styles.detalhes}>{detalhes.join(' · ')}</Text> : null}
          {item.Genres?.length ? <Text style={styles.detalhes} numberOfLines={1}>{item.Genres.slice(0, 3).join(', ')}</Text> : null}
        </View>
      </View>
      {item.Overview ? <Sinopse texto={item.Overview} /> : null}
    </View>
  );
}

function Sinopse({ texto }: { texto: string }) {
  const [aberta, setAberta] = useState(false);
  return (
    <Pressable onPress={() => setAberta((v) => !v)} style={styles.secao} accessibilityHint="Toque para ver tudo">
      <Text style={styles.sinopse} numberOfLines={aberta ? undefined : 4}>{texto}</Text>
    </Pressable>
  );
}

function BotaoAssistir({ servidorId, item, rotulo }: { servidorId: string; item: jf.ItemJellyfin; rotulo?: string }) {
  const posicao = jf.ticksParaSegundos(item.UserData?.PlaybackPositionTicks);
  const texto = rotulo ?? (posicao > 5 ? `Continuar de ${formatarDuracao(posicao)}` : 'Assistir');
  return <Botao rotulo={texto} icone="play" onPress={() => assistirJellyfin(servidorId, item.Id)} />;
}

function Serie({ servidor, deviceId, serie }: { servidor: jf.ServidorJellyfin; deviceId: string; serie: jf.ItemJellyfin }) {
  const { dados: temporadas } = useCarregar(() => jf.temporadas(servidor, deviceId, serie.Id), [servidor, deviceId, serie.Id]);
  const { dados: proximo } = useCarregar(() => jf.proximoEpisodio(servidor, deviceId, serie.Id), [servidor, deviceId, serie.Id]);
  const [escolhida, setEscolhida] = useState<string | null>(null);

  // Começa na temporada do próximo episódio, ou na primeira.
  const temporadaId = escolhida ?? proximo?.SeasonId ?? temporadas?.[0]?.Id;
  const chips = useMemo(() => (temporadas ?? []).map((t) => ({ valor: t.Id, rotulo: t.Name })), [temporadas]);
  
  const { dados: episodios, carregando, erro } = useCarregar(
    temporadas ? () => jf.episodios(servidor, deviceId, serie.Id, temporadas.length ? temporadaId : undefined) : null,
    [servidor, deviceId, serie.Id, temporadaId, temporadas],
  );

  return (
    <View style={{ gap: 12 }}>
      {proximo ? (
        <View style={styles.secao}>
          <BotaoAssistir
            servidorId={servidor.id}
            item={proximo}
            rotulo={`${jf.ticksParaSegundos(proximo.UserData?.PlaybackPositionTicks) > 5 ? 'Continuar' : 'Assistir'} ${jf.rotuloEpisodio(proximo)}`.trim()}
          />
        </View>
      ) : null}

      {chips.length > 1 ? <Chips itens={chips} selecionado={temporadaId ?? null} onSelecionar={setEscolhida} /> : null}

      <View style={[styles.secao, { gap: 14 }]}>
        {carregando && !episodios ? <ActivityIndicator color={cores.destaque} /> : null}
        {erro ? <Text style={styles.detalhes}>{erro}</Text> : null}
        {episodios?.map((ep) => <LinhaEpisodio key={ep.Id} servidor={servidor} ep={ep} />)}
        {episodios && !episodios.length ? <Text style={styles.detalhes}>Nenhum episódio nesta temporada.</Text> : null}
      </View>
    </View>
  );
}

function LinhaEpisodio({ servidor, ep }: { servidor: jf.ServidorJellyfin; ep: jf.ItemJellyfin }) {
  const imagem = jf.imagemLarga(servidor, ep, 400);
  const progresso = jf.progressoDe(ep);
  const duracao = jf.ticksParaSegundos(ep.RunTimeTicks);
  return (
    <Pressable
      onPress={() => assistirJellyfin(servidor.id, ep.Id)}
      style={({ pressed }) => [styles.episodio, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={`${jf.rotuloEpisodio(ep)} ${ep.Name}${ep.UserData?.Played ? ', assistido' : ''}`}
    >
      <View style={styles.episodioCapa}>
        {imagem ? <Image source={{ uri: imagem }} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={ep.Id} /> : null}
        <Ionicons name="play-circle" size={30} color="rgba(255,255,255,0.9)" />
        {progresso > 0 && !ep.UserData?.Played ? (
          <View style={styles.barra}>
            <View style={[styles.barraCheia, { width: `${progresso * 100}%` }]} />
          </View>
        ) : null}
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={styles.episodioNome} numberOfLines={2}>
          {ep.IndexNumber != null ? `${ep.IndexNumber}. ` : ''}
          {ep.Name}
        </Text>
        <Text style={styles.detalhes}>
          {[duracao ? formatarDuracao(duracao) : '', ep.UserData?.Played ? 'Assistido' : ''].filter(Boolean).join(' · ')}
        </Text>
        {ep.Overview ? <Text style={styles.episodioSinopse} numberOfLines={2}>{ep.Overview}</Text> : null}
      </View>
    </Pressable>
  );
}

/** Coleções e pastas: mostra o que tem dentro. */
function Colecao({ servidor, deviceId, pasta }: { servidor: jf.ServidorJellyfin; deviceId: string; pasta: jf.ItemJellyfin }) {
  const { dados, carregando } = useCarregar(
    () => jf.itensDaBiblioteca(servidor, deviceId, { Id: pasta.Id }, { limite: 200 }),
    [servidor, deviceId, pasta.Id],
  );
  if (carregando && !dados) return <ActivityIndicator color={cores.destaque} />;
  return (
    <View style={[styles.secao, styles.grade]}>
      {dados?.Items.map((i) => (
        <View key={i.Id} style={styles.celula}>
          <PosterJellyfin servidor={servidor} item={i} onPress={(x) => abrirItemJellyfin(servidor.id, x)} />
        </View>
      ))}
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  fundo: { height: 200, backgroundColor: cores.superficie },
  fundoVeu: { ...StyleSheet.absoluteFill, backgroundColor: cores.fundo, opacity: 0.35 },
  cabecalho: { flexDirection: 'row', gap: 14, paddingHorizontal: 16, marginTop: -70 },
  capa: {
    width: 104,
    aspectRatio: 2 / 3,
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
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  celula: { width: '30.5%' },
}));
