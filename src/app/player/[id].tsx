import Ionicons from '@expo/vector-icons/Ionicons';
import { useEvent, useEventListener } from 'expo';
import { router, useLocalSearchParams } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoSource, VideoView } from 'expo-video';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import {
  Directions,
  GestureDetector,
  useFlingGesture,
  useLongPressGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChannelLogo } from '../../components/ChannelLogo';
import { EmptyState } from '../../components/EmptyState';
import { MenuCanal } from '../../components/MenuCanal';
import { useCanais, useReservas } from '../../hooks/useCanais';
import { usePausarForaDeFoco } from '../../hooks/usePausarForaDeFoco';
import { useAgoraPassando } from '../../store/epg';
import { useEhFavorito, useFavoritos } from '../../store/favoritos';
import { useHistorico } from '../../store/historico';
import { abrirMenuCanal, useMenuCanal } from '../../store/menuCanal';
import { usePlaylists } from '../../store/playlists';
import { useStatus } from '../../store/status';
import { escuro as cores, useTemaAtual } from '../../theme';
import { Channel } from '../../types';

const TEMPO_BARRA_MS = 3000;

export default function PlayerScreen() {
  // O player é sempre escuro; só a tela de "não encontrado" segue o tema.
  const tema = useTemaAtual();
  const { id } = useLocalSearchParams<{ id: string }>();
  const canais = useCanais();
  const iniciado = usePlaylists((s) => s.iniciado);
  const filaSalva = usePlaylists((s) => s.fila);

  // Sem fila (ex.: aberto por link), usa todos os canais.
  const fila = useMemo(() => (filaSalva.length ? filaSalva : canais.map((c) => c.id)), [filaSalva, canais]);
  const canal = useMemo(() => canais.find((c) => c.id === id), [canais, id]);
  const reservas = useReservas(canal);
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
      <SafeAreaView style={[styles.tela, { backgroundColor: tema.fundo }]}>
        {iniciado ? (
          <EmptyState
            icone="alert-circle-outline"
            titulo="Canal não encontrado"
            acao={{ rotulo: 'Voltar', onPress: () => router.back() }}
          />
        ) : (
          <ActivityIndicator style={{ flex: 1 }} size="large" color={tema.texto} />
        )}
      </SafeAreaView>
    );
  }

  return (
    <Player
      key={canal.id}
      canal={canal}
      reservas={reservas}
      posicao={posicao}
      total={fila.length}
      onProximo={() => trocar(1)}
      onAnterior={() => trocar(-1)}
    />
  );
}

type PlayerProps = {
  canal: Channel;
  /** Outros links do mesmo canal, tentados em ordem se o principal falhar. */
  reservas: Channel[];
  posicao: number;
  total: number;
  onProximo: () => void;
  onAnterior: () => void;
};

function fonteDo(canal: Channel, nome: string): VideoSource {
  return {
    uri: canal.url,
    contentType: 'hls',
    headers: canal.headers,
    metadata: { title: nome, artwork: canal.logo },
  };
}

function hora(ms: number) {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function Player({ canal, reservas, posicao, total, onProximo, onAnterior }: PlayerProps) {
  const { width, height } = useWindowDimensions();
  const paisagem = width > height;
  const favorito = useEhFavorito(canal.id);
  const { atual, proximo } = useAgoraPassando(canal);
  const nomesDasListas = usePlaylists((s) => s.playlists);

  // Fonte tocando agora: o link principal ou um link reserva.
  const [fonte, setFonte] = useState(canal);
  const [semMaisReservas, setSemMaisReservas] = useState(false);
  const fonteAtual = useRef(canal);
  const tentativa = useRef(0);
  const registrado = useRef(false);
  const usandoReserva = fonte.id !== canal.id;
  const listaDaReserva = nomesDasListas.find((p) => p.id === fonte.playlistId)?.nome;

  const player = useVideoPlayer(fonteDo(canal, canal.nome), (p) => {
    p.play();
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  usePausarForaDeFoco(player);

  // Reage só a mudanças reais de status (um efeito rodaria de novo ao trocar de fonte).
  useEventListener(player, 'statusChange', ({ status: novo }) => {
    const atualFonte = fonteAtual.current;
    if (novo === 'readyToPlay') {
      useStatus.getState().marcar(atualFonte.id, 'no-ar');
      // Entra em "Continue assistindo" quando o canal realmente começa a tocar.
      if (!registrado.current) {
        registrado.current = true;
        useHistorico.getState().registrar('canal', canal.id);
      }
    }
    if (novo === 'error') {
      useStatus.getState().marcar(atualFonte.id, 'fora-do-ar');
      // Link reserva: o mesmo canal em outra lista (ou outro feed) assume.
      const reserva = reservas[tentativa.current];
      if (reserva) {
        tentativa.current += 1;
        fonteAtual.current = reserva;
        setFonte(reserva);
        player.replace(fonteDo(reserva, canal.nome));
        player.play();
      } else {
        setSemMaisReservas(true);
      }
    }
  });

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
  // Toque longo no vídeo: informações e programação do canal.
  const abrirProgramacao = () => abrirMenuCanal(canal, undefined, 'player');
  const segurar = useLongPressGesture({
    runOnJS: true,
    disableReanimated: true,
    minDuration: 450,
    onActivate: abrirProgramacao,
  });
  const gestos = useSimultaneousGestures(paraCima, paraBaixo, toque, segurar);

  // Ao trocar de canal ou fechar o player, o painel deste canal não fica aberto.
  useEffect(() => () => {
    if (useMenuCanal.getState().origem === 'player') useMenuCanal.getState().fechar();
  }, []);

  function tentarDeNovo() {
    tentativa.current = 0;
    fonteAtual.current = canal;
    setFonte(canal);
    setSemMaisReservas(false);
    player.replace(fonteDo(canal, canal.nome));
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

        {(status === 'loading' || (status === 'error' && !semMaisReservas)) && (
          <View style={styles.sobreposicao} pointerEvents="none">
            <ChannelLogo uri={canal.logo} tamanho={72} />
            <ActivityIndicator size="large" color={cores.texto} />
            <Text style={styles.textoClaro}>
              {usandoReserva ? 'Tentando link reserva…' : `Carregando ${canal.nome}…`}
            </Text>
          </View>
        )}

        {semMaisReservas && (
          <View style={[styles.sobreposicao, { backgroundColor: cores.fundo }]}>
            <Ionicons name="cloud-offline-outline" size={56} color={cores.textoSecundario} />
            <Text style={styles.erroTitulo}>Canal indisponível</Text>
            <Text style={styles.erroTexto}>
              {canal.nome} não está respondendo agora
              {reservas.length ? ` (tentamos ${reservas.length + 1} links).` : '.'}
            </Text>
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
            <Pressable onPress={() => router.back()} style={styles.botaoRedondo} accessibilityLabel="Fechar player" hitSlop={12}>
              <Ionicons name="chevron-down" size={26} color="#fff" />
            </Pressable>
            <View style={{ flex: 1 }} pointerEvents="none">
              <Text style={styles.titulo} numberOfLines={1}>{canal.nome}</Text>
              {atual ? (
                <Text style={styles.subtitulo} numberOfLines={1}>
                  <Text style={{ color: cores.noAr, fontWeight: '600' }}>Agora: </Text>
                  {atual.titulo}
                  {proximo ? `  ·  ${hora(proximo.inicio)} ${proximo.titulo}` : ''}
                </Text>
              ) : total > 1 ? (
                <Text style={styles.subtitulo}>
                  {posicao + 1} de {total} · deslize ↑↓ para trocar
                </Text>
              ) : null}
              {usandoReserva && status === 'readyToPlay' && (
                <Text style={styles.reserva} numberOfLines={1}>
                  Link reserva{listaDaReserva ? ` · ${listaDaReserva}` : ''}
                </Text>
              )}
            </View>
            <Pressable
              onPress={abrirProgramacao}
              style={styles.botaoRedondo}
              accessibilityLabel="Programação e informações do canal"
              hitSlop={12}
            >
              <Ionicons name="calendar-outline" size={22} color="#fff" />
            </Pressable>
            <Pressable
              onPress={() => useFavoritos.getState().alternar(canal.id)}
              style={styles.botaoRedondo}
              accessibilityLabel={favorito ? 'Remover dos favoritos' : 'Favoritar'}
              hitSlop={12}
            >
              <Ionicons name={favorito ? 'star' : 'star-outline'} size={22} color={favorito ? cores.favorito : '#fff'} />
            </Pressable>
          </SafeAreaView>
        )}
        <MenuCanal origem="player" />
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
  botaoRedondo: { backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 20, padding: 6 },
  titulo: { color: '#fff', fontSize: 16, fontWeight: '600', textShadowColor: '#000', textShadowRadius: 4 },
  subtitulo: { color: '#ddd', fontSize: 12, textShadowColor: '#000', textShadowRadius: 4 },
  reserva: { color: cores.favorito, fontSize: 11, fontWeight: '600', marginTop: 2 },
});
