import Ionicons from '@expo/vector-icons/Ionicons';
import { useEvent } from 'expo';
import { router, useLocalSearchParams } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoSource, VideoView } from 'expo-video';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import {
  Directions,
  GestureDetector,
  useFlingGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChannelLogo } from '../../components/ChannelLogo';
import { EmptyState } from '../../components/EmptyState';
import { useCanais } from '../../hooks/useCanais';
import { usePlaylists } from '../../store/playlists';
import { useStatus } from '../../store/status';
import { cores } from '../../theme';
import { Channel } from '../../types';

const TEMPO_BARRA_MS = 3000;

export default function PlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const canais = useCanais();
  const iniciado = usePlaylists((s) => s.iniciado);
  const filaSalva = usePlaylists((s) => s.fila);

  // Sem fila (ex.: aberto por link), usa todos os canais.
  const fila = useMemo(() => (filaSalva.length ? filaSalva : canais.map((c) => c.id)), [filaSalva, canais]);
  const canal = useMemo(() => canais.find((c) => c.id === id), [canais, id]);
  const posicao = fila.indexOf(id);

  // Libera a rotação só no player; as abas continuam em retrato.
  useEffect(() => {
    ScreenOrientation.unlockAsync().catch(() => {});
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    };
  }, []);

  const trocar = useCallback(
    (passo: 1 | -1) => {
      if (fila.length < 2) return;
      const atual = posicao === -1 ? 0 : posicao;
      const proximo = fila[(atual + passo + fila.length) % fila.length];
      router.setParams({ id: proximo });
    },
    [fila, posicao],
  );

  if (!canal) {
    return (
      <SafeAreaView style={styles.tela}>
        {iniciado ? (
          <EmptyState
            icone="alert-circle-outline"
            titulo="Canal não encontrado"
            acao={{ rotulo: 'Voltar', onPress: () => router.back() }}
          />
        ) : (
          <ActivityIndicator style={{ flex: 1 }} size="large" color={cores.texto} />
        )}
      </SafeAreaView>
    );
  }

  return (
    <Player
      key={canal.id}
      canal={canal}
      posicao={posicao}
      total={fila.length}
      onProximo={() => trocar(1)}
      onAnterior={() => trocar(-1)}
    />
  );
}

type PlayerProps = {
  canal: Channel;
  posicao: number;
  total: number;
  onProximo: () => void;
  onAnterior: () => void;
};

function fonteDo(canal: Channel): VideoSource {
  return {
    uri: canal.url,
    contentType: 'hls',
    headers: canal.headers,
    metadata: { title: canal.nome, artwork: canal.logo },
  };
}

function Player({ canal, posicao, total, onProximo, onAnterior }: PlayerProps) {
  const { width, height } = useWindowDimensions();
  const paisagem = width > height;

  const player = useVideoPlayer(fonteDo(canal), (p) => {
    p.play();
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });

  // O que acontece no player também atualiza o indicador do canal.
  useEffect(() => {
    if (status === 'readyToPlay') useStatus.getState().marcar(canal.id, 'no-ar');
    if (status === 'error') useStatus.getState().marcar(canal.id, 'fora-do-ar');
  }, [status, canal.id]);

  // Barra superior: sempre visível em retrato; em paisagem some após alguns segundos.
  const [barraVisivel, setBarraVisivel] = useState(true);
  useEffect(() => {
    if (!paisagem || !barraVisivel) return;
    const t = setTimeout(() => setBarraVisivel(false), TEMPO_BARRA_MS);
    return () => clearTimeout(t);
  }, [paisagem, barraVisivel]);
  const mostrarBarra = !paisagem || barraVisivel;

  // Deslizar para cima → próximo canal; para baixo → anterior. Toque mostra a barra.
  // (o plugin de worklets não aceita spread nestes objetos, então as opções vão por extenso)
  const paraCima = useFlingGesture({
    runOnJS: true,
    disableReanimated: true,
    direction: Directions.UP,
    onActivate: onProximo,
  });
  const paraBaixo = useFlingGesture({
    runOnJS: true,
    disableReanimated: true,
    direction: Directions.DOWN,
    onActivate: onAnterior,
  });
  const toque = useTapGesture({
    runOnJS: true,
    disableReanimated: true,
    onActivate: () => setBarraVisivel(true),
  });
  const gestos = useSimultaneousGestures(paraCima, paraBaixo, toque);

  function tentarDeNovo() {
    player.replace(fonteDo(canal));
    player.play();
  }

  return (
    <GestureDetector gesture={gestos}>
      <View style={styles.tela}>
        <StatusBar hidden={paisagem} style="light" />
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          nativeControls={status !== 'error'}
          fullscreenOptions={{ enable: true }}
        />

        {status === 'loading' && (
          <View style={styles.sobreposicao} pointerEvents="none">
            <ChannelLogo uri={canal.logo} tamanho={72} />
            <ActivityIndicator size="large" color={cores.texto} />
            <Text style={styles.textoClaro}>Carregando {canal.nome}…</Text>
          </View>
        )}

        {status === 'error' && (
          <View style={[styles.sobreposicao, { backgroundColor: cores.fundo }]}>
            <Ionicons name="cloud-offline-outline" size={56} color={cores.textoSecundario} />
            <Text style={styles.erroTitulo}>Canal indisponível</Text>
            <Text style={styles.erroTexto}>{canal.nome} não está respondendo agora.</Text>
            <View style={styles.botoes}>
              <Pressable style={[styles.botao, styles.botaoSecundario]} onPress={tentarDeNovo}>
                <Text style={styles.botaoTexto}>Tentar de novo</Text>
              </Pressable>
              {total > 1 && (
                <Pressable style={styles.botao} onPress={onProximo}>
                  <Text style={styles.botaoTexto}>Próximo canal</Text>
                </Pressable>
              )}
            </View>
          </View>
        )}

        {mostrarBarra && (
          <SafeAreaView style={styles.topo} edges={['top', 'left', 'right']} pointerEvents="box-none">
            <Pressable onPress={() => router.back()} style={styles.voltar} accessibilityLabel="Fechar player" hitSlop={12}>
              <Ionicons name="chevron-down" size={26} color="#fff" />
            </Pressable>
            <View style={{ flexShrink: 1 }} pointerEvents="none">
              <Text style={styles.titulo} numberOfLines={1}>{canal.nome}</Text>
              {total > 1 && (
                <Text style={styles.subtitulo}>
                  {posicao + 1} de {total} · deslize ↑↓ para trocar
                </Text>
              )}
            </View>
          </SafeAreaView>
        )}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#000' },
  sobreposicao: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  textoClaro: { color: cores.texto },
  erroTitulo: { color: cores.texto, fontSize: 18, fontWeight: '600' },
  erroTexto: { color: cores.textoSecundario, textAlign: 'center' },
  botoes: { flexDirection: 'row', gap: 12, marginTop: 8 },
  botao: { backgroundColor: cores.destaque, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 10 },
  botaoSecundario: { backgroundColor: cores.superficie },
  botaoTexto: { color: '#fff', fontWeight: '600' },
  topo: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
  },
  voltar: { backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 20, padding: 6 },
  titulo: { color: '#fff', fontSize: 16, fontWeight: '600', textShadowColor: '#000', textShadowRadius: 4 },
  subtitulo: { color: '#ddd', fontSize: 12, textShadowColor: '#000', textShadowRadius: 4 },
});
