import Ionicons from '@expo/vector-icons/Ionicons';
import { useEvent, useEventListener } from 'expo';
import { router, useLocalSearchParams } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoPlayer, VideoView } from 'expo-video';
import { ComponentProps, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '../../components/EmptyState';
import {
  formatarDuracao,
  formatoSuportado,
  MENSAGEM_FORMATO,
  uriDoArquivo,
  useBiblioteca,
} from '../../store/biblioteca';
import { useHistorico } from '../../store/historico';
import { escuro as cores, useTemaAtual } from '../../theme';
import { Midia } from '../../types';
import { usePausarForaDeFoco } from '../../hooks/usePausarForaDeFoco';

const PULO_S = 10;
const TEMPO_CONTROLES_MS = 3500;
/** De quanto em quanto tempo a posição é gravada enquanto toca. */
const GRAVAR_A_CADA_S = 5;

/** Pula para um ponto (fora do componente: o lint do React não deixa alterar o player direto). */
function irPara(player: VideoPlayer, segundos: number) {
  player.currentTime = Math.max(0, segundos);
}

export default function MidiaScreen() {
  // O player é sempre escuro; só as telas de erro seguem o tema.
  const tema = useTemaAtual();
  const { id } = useLocalSearchParams<{ id: string }>();
  const midia = useBiblioteca((s) => s.midias.find((m) => m.id === id));
  const carregado = useBiblioteca((s) => s.carregado);

  useEffect(() => {
    ScreenOrientation.unlockAsync().catch(() => {});
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    };
  }, []);

  if (!midia) {
    return (
      <SafeAreaView style={[styles.tela, { backgroundColor: tema.fundo }]}>
        {carregado ? (
          <EmptyState icone="alert-circle-outline" titulo="Arquivo não encontrado" acao={{ rotulo: 'Voltar', onPress: () => router.back() }} />
        ) : (
          <ActivityIndicator style={{ flex: 1 }} size="large" color={tema.texto} />
        )}
      </SafeAreaView>
    );
  }
  // A chave fixa a mídia: renomear não recria o player.
  return <Reprodutor key={midia.id} midia={midia} />;
}

function Reprodutor({ midia }: { midia: Midia }) {
  const tema = useTemaAtual();
  const { width, height } = useWindowDimensions();
  const paisagem = width > height;
  // Posição salva na hora de abrir (a gravação durante a reprodução não deve mexer nisso).
  const [inicio] = useState(midia.posicao);

  const player = useVideoPlayer({ uri: uriDoArquivo(midia.arquivo), metadata: { title: midia.nome } }, (p) => {
    p.timeUpdateEventInterval = 1;
    p.play();
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  usePausarForaDeFoco(player);
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const tempo = useEvent(player, 'timeUpdate');
  const [duracao, setDuracao] = useState(midia.duracao);
  const atual = tempo?.currentTime ?? 0;

  const retomado = useRef(false);
  const ultimoTempo = useRef(inicio);
  const ultimaGravacao = useRef(inicio);
  const [aviso, setAviso] = useState<string | null>(null);
  const [controles, setControles] = useState(true);

  const gravar = (posicao: number) => {
    ultimaGravacao.current = posicao;
    useBiblioteca.getState().salvarPosicao(midia.id, posicao, player.duration || duracao);
  };

  useEventListener(player, 'sourceLoad', ({ duration }) => {
    if (duration > 0) setDuracao(duration);
    // Retoma de onde parou (se não for praticamente o começo).
    if (!retomado.current) {
      retomado.current = true;
      if (inicio > 3 && (!duration || inicio < duration - 10)) {
        irPara(player, inicio);
        setAviso(`Continuando de ${formatarDuracao(inicio)}`);
      }
      useHistorico.getState().registrar('midia', midia.id, inicio);
    }
  });

  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    ultimoTempo.current = currentTime;
    if (Math.abs(currentTime - ultimaGravacao.current) >= GRAVAR_A_CADA_S) gravar(currentTime);
  });

  useEventListener(player, 'playingChange', ({ isPlaying: tocando }) => {
    if (!tocando) gravar(ultimoTempo.current);
  });

  useEventListener(player, 'playToEnd', () => {
    gravar(player.duration || duracao);
    setControles(true);
  });

  // Ao sair, grava a última posição conhecida (o player já pode ter sido liberado).
  useEffect(() => {
    return () => {
      useBiblioteca.getState().salvarPosicao(midia.id, ultimoTempo.current);
    };
  }, [midia.id]);

  // Some com o aviso "Continuando de…".
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 2500);
    return () => clearTimeout(t);
  }, [aviso]);

  // Controles somem sozinhos enquanto toca.
  useEffect(() => {
    if (!controles || !isPlaying) return;
    const t = setTimeout(() => setControles(false), TEMPO_CONTROLES_MS);
    return () => clearTimeout(t);
  }, [controles, isPlaying, atual]);

  const pular = (segundos: number) => {
    player.seekBy(segundos);
    setControles(true);
  };
  const alternar = () => {
    if (isPlaying) player.pause();
    else {
      if (duracao && atual >= duracao - 0.5) irPara(player, 0);
      player.play();
    }
    setControles(true);
  };

  const [larguraBarra, setLarguraBarra] = useState(0);
  const progresso = duracao > 0 ? Math.min(1, atual / duracao) : 0;

  if (status === 'error') {
    const texto = formatoSuportado(midia.extensao)
      ? 'Não consegui tocar esse arquivo. Ele pode estar corrompido ou usar um formato que este celular não toca.'
      : MENSAGEM_FORMATO;
    return (
      <SafeAreaView style={[styles.tela, styles.centro, { backgroundColor: tema.fundo }]}>
        <EmptyState icone="alert-circle-outline" titulo={midia.nome} texto={texto} acao={{ rotulo: 'Voltar', onPress: () => router.back() }} />
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.tela}>
      <StatusBar hidden={paisagem && !controles} style="light" />
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} />

      {midia.tipo === 'audio' ? (
        <View style={[styles.cobrir, styles.centro, { gap: 16 }]} pointerEvents="none">
          <View style={styles.discoAudio}>
            <Ionicons name="musical-notes" size={64} color={cores.favorito} />
          </View>
          <Text style={styles.nomeAudio} numberOfLines={2}>{midia.nome}</Text>
        </View>
      ) : null}

      {/* Toque em qualquer lugar mostra ou esconde os controles. */}
      <Pressable style={styles.cobrir} onPress={() => setControles((v) => !v)} accessibilityLabel="Mostrar controles" />

      {status === 'loading' ? (
        <View style={[styles.cobrir, styles.centro]} pointerEvents="none">
          <ActivityIndicator size="large" color={cores.texto} />
        </View>
      ) : null}

      {aviso ? (
        <View style={styles.aviso} pointerEvents="none">
          <Text style={styles.avisoTexto}>{aviso}</Text>
        </View>
      ) : null}

      {controles ? (
        <>
          <View style={[styles.cobrir, styles.sombra]} pointerEvents="none" />
          <SafeAreaView style={styles.topo} edges={['top', 'left', 'right']} pointerEvents="box-none">
            <Botao icone="chevron-down" tamanho={26} rotulo="Fechar" onPress={() => router.back()} />
            <Text style={styles.titulo} numberOfLines={1}>{midia.nome}</Text>
          </SafeAreaView>

          <View style={[styles.cobrir, styles.centro, styles.meio]} pointerEvents="box-none">
            <Botao icone="play-back" tamanho={30} rotulo={`Voltar ${PULO_S} segundos`} onPress={() => pular(-PULO_S)} texto="10" />
            <Botao
              icone={isPlaying ? 'pause' : 'play'}
              tamanho={44}
              rotulo={isPlaying ? 'Pausar' : 'Tocar'}
              onPress={alternar}
              grande
            />
            <Botao icone="play-forward" tamanho={30} rotulo={`Avançar ${PULO_S} segundos`} onPress={() => pular(PULO_S)} texto="10" />
          </View>

          <SafeAreaView style={styles.base} edges={['bottom', 'left', 'right']} pointerEvents="box-none">
            <Pressable
              style={styles.areaBarra}
              onLayout={(e) => setLarguraBarra(e.nativeEvent.layout.width)}
              onPress={(e) => {
                if (!larguraBarra || !duracao) return;
                irPara(player, (e.nativeEvent.locationX / larguraBarra) * duracao);
                setControles(true);
              }}
              accessibilityRole="adjustable"
              accessibilityLabel="Posição"
              accessibilityValue={{ min: 0, max: Math.round(duracao), now: Math.round(atual), text: formatarDuracao(atual) }}
              accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
              onAccessibilityAction={(e) => pular(e.nativeEvent.actionName === 'increment' ? PULO_S : -PULO_S)}
            >
              <View style={styles.trilho}>
                <View style={[styles.trilhoCheio, { width: `${progresso * 100}%` }]} />
              </View>
              <View style={[styles.bolinha, { left: progresso * larguraBarra - 7 }]} />
            </Pressable>
            <View style={styles.tempos}>
              <Text style={styles.tempo}>{formatarDuracao(atual)}</Text>
              <Text style={styles.tempo}>{duracao ? `-${formatarDuracao(Math.max(0, duracao - atual))}` : '--:--'}</Text>
            </View>
          </SafeAreaView>
        </>
      ) : null}
    </View>
  );
}

type BotaoProps = {
  icone: ComponentProps<typeof Ionicons>['name'];
  tamanho: number;
  rotulo: string;
  onPress: () => void;
  texto?: string;
  grande?: boolean;
};

function Botao({ icone, tamanho, rotulo, onPress, texto, grande }: BotaoProps) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      accessibilityLabel={rotulo}
      accessibilityRole="button"
      style={({ pressed }) => [styles.botao, grande && styles.botaoGrande, pressed && { opacity: 0.6 }]}
    >
      <Ionicons name={icone} size={tamanho} color="#fff" />
      {texto ? <Text style={styles.botaoTexto}>{texto}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#000' },
  centro: { alignItems: 'center', justifyContent: 'center' },
  cobrir: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  sombra: { backgroundColor: 'rgba(0,0,0,0.35)' },
  discoAudio: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: cores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nomeAudio: { color: cores.texto, fontSize: 18, fontWeight: '600', textAlign: 'center', paddingHorizontal: 32 },
  topo: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8 },
  titulo: { color: '#fff', fontSize: 16, fontWeight: '600', flex: 1 },
  meio: { flexDirection: 'row', gap: 40 },
  botao: { alignItems: 'center', justifyContent: 'center', padding: 8, borderRadius: 40 },
  botaoGrande: { backgroundColor: 'rgba(255,255,255,0.15)', width: 76, height: 76 },
  botaoTexto: { color: '#fff', fontSize: 11, fontWeight: '700', marginTop: -2 },
  base: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingBottom: 12 },
  areaBarra: { height: 32, justifyContent: 'center' },
  trilho: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  trilhoCheio: { height: 4, backgroundColor: cores.destaque },
  bolinha: { position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: '#fff' },
  tempos: { flexDirection: 'row', justifyContent: 'space-between' },
  tempo: { color: '#ddd', fontSize: 12, fontVariant: ['tabular-nums'] },
  aviso: {
    position: 'absolute',
    top: '18%',
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  avisoTexto: { color: '#fff', fontSize: 14 },
});
