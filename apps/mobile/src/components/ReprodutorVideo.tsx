import Ionicons from '@expo/vector-icons/Ionicons';
import { useEvent, useEventListener } from 'expo';
import * as DocumentPicker from 'expo-document-picker';
import { lerBytes } from '../arquivoLocal';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SubtitleTrack, useVideoPlayer, VideoPlayer, VideoSource, VideoView } from 'expo-video';
import { ComponentProps, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, LayoutAnimation, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Degrade } from './Degrade';
import { segundosNaBarra } from '../posicaoNaBarra';
import { Pressionavel as Pressable } from './Pressionavel';
import { Directions, GestureDetector, useFlingGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GESTOS_NO_VIDEO, useMouseNoPlayer } from '../hooks/useMouseNoPlayer';
import { usePausarForaDeFoco } from '../hooks/usePausarForaDeFoco';
import { useComecarTocando } from '../hooks/useComecarTocando';
import { useVolume } from '../hooks/useVolume';
import { type QualidadeExterna, useQualidadeDoPlayer } from '../hooks/useQualidadeDoPlayer';
import { SeloQualidade } from './SeloQualidade';
import { ControleVolume } from './ControleVolume';
import { mensagemDe } from '@telinha/core/sources/erro';
import { Cue, falaEm, legendaDosBytes, normalizarIdioma } from '@telinha/core/sources/legendas';
import { formatarDuracao } from '../store/biblioteca';
import { TAMANHOS_LEGENDA, usePreferenciasPlayer } from '../store/preferenciasPlayer';
import { escuro as cores, useTemaAtual } from '../theme';
import { AvisoSemImagem } from './AvisoSemImagem';
import { EmptyState } from './EmptyState';
import { InfoVideo, ItemFila, OpcaoLegenda, PainelInfo, PainelLegendas, PainelLista } from './PaineisPlayer';
import { APARELHO, TROCAR_VIDEO } from '../textos';
import { useAtalhos } from '../hooks/useAtalhos';
import { useBotaoTelaCheia } from '../hooks/useRotacaoDoPlayer';
import { avisar } from './Dialogo';

export type { InfoVideo, ItemFila } from './PaineisPlayer';

const PULO_S = 10;
const TEMPO_CONTROLES_MS = 3500;
/** De quanto em quanto tempo a posição é gravada enquanto toca. */
const GRAVAR_A_CADA_S = 5;

/** Legenda de fora do vídeo (servidor, add-on, arquivo), desenhada pelo app por cima do vídeo. */
export type FonteLegenda = {
  id: string;
  rotulo: string;
  /** Código do idioma ("pt", "por", "en"…), para escolher sozinho da próxima vez. */
  idioma?: string;
  /** De onde veio (ex.: nome do add-on). */
  origem?: string;
  /** Liga sozinha ao abrir (ex.: a legenda que a pessoa guardou para este vídeo). */
  automatica?: boolean;
  carregar: () => Promise<Cue[]>;
};

type Painel = 'info' | 'lista' | 'legendas' | null;

type Legenda = { tipo: 'nenhuma' } | { tipo: 'nativa' } | { tipo: 'externa'; id: string; cues: Cue[] };

// Fora do componente: a regra de hooks não deixa alterar o objeto devolvido por um hook.
function irPara(player: VideoPlayer, segundos: number) {
  // Um valor não finito derruba o <video> da web ("non-finite"); melhor não pular.
  if (Number.isFinite(segundos)) player.currentTime = Math.max(0, segundos);
}
function trilhaNativa(player: VideoPlayer, trilha: SubtitleTrack | null) {
  player.subtitleTrack = trilha;
}
/** Legenda desenhada pelo app precisa de um relógio mais fino que 1 s. */
function intervaloDeTempo(player: VideoPlayer, segundos: number) {
  player.timeUpdateEventInterval = segundos;
}

type Props = {
  fonte: VideoSource;
  titulo: string;
  /** Linha menor embaixo do título (ex.: "T1E2 · Nome do episódio"). */
  subtitulo?: string;
  /** Mostra um disco em vez de vídeo. */
  audio?: boolean;
  /** Onde começar, em segundos. */
  inicio: number;
  duracaoInicial?: number;
  /** Chamado a cada ~5 s, ao pausar, no fim e ao sair. */
  onPosicao: (posicao: number, duracao: number, tocando: boolean) => void;
  /** Chamado uma vez, quando o vídeo carrega. */
  onCarregou?: (inicio: number) => void;
  /** Texto da tela de erro. */
  mensagemErro: string;
  /** Botão extra no fim do vídeo (ex.: próximo episódio). */
  aoTerminar?: { rotulo: string; onPress: () => void };
  /** Botão de tela cheia: deita ou levanta o vídeo (fica na tela de cima para valer ao trocar de vídeo). */
  onGirar: () => void;
  /** Informações (deslizar ↑, toque longo ou botão ⓘ). */
  info?: InfoVideo;
  /** Outros vídeos para trocar (deslizar ← → e ↓, botões ⏮ ⏭). */
  fila?: { titulo: string; itens: ItemFila[]; atualId: string; onEscolher: (id: string) => void };
  legendas?: FonteLegenda[];
  /** A pessoa abriu um arquivo de legenda do celular (para guardar junto do vídeo). */
  onArquivoLegenda?: (uri: string, nome: string) => void;
  /** Qualidades que o servidor converte (Jellyfin). Sem isto, vale o que o próprio vídeo oferece. */
  qualidade?: QualidadeExterna;
};

/** Player de vídeos com começo e fim: arquivos do celular, Jellyfin e add-ons. */
export function ReprodutorVideo({
  fonte,
  titulo,
  subtitulo,
  audio,
  inicio,
  duracaoInicial = 0,
  onPosicao,
  onCarregou,
  mensagemErro,
  aoTerminar,
  onGirar,
  info,
  fila,
  legendas = [],
  onArquivoLegenda,
  qualidade: qualidadeExterna,
}: Props) {
  const tema = useTemaAtual();
  const { width, height } = useWindowDimensions();
  const paisagem = width > height;
  const telaCheia = useBotaoTelaCheia(paisagem);

  // Callbacks mais recentes, sem recriar os listeners do player.
  const aoMudar = useRef(onPosicao);
  useEffect(() => {
    aoMudar.current = onPosicao;
  }, [onPosicao]);

  const linkDaFonte = linkHttp(fonte);
  const player = useVideoPlayer(fonte, (p) => {
    p.timeUpdateEventInterval = 1;
    p.play();
  });
  useComecarTocando(player);
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  usePausarForaDeFoco(player);
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const volume = useVolume(player);
  const qualidade = useQualidadeDoPlayer(player, qualidadeExterna);
  const { availableSubtitleTracks: nativas } = useEvent(player, 'availableSubtitleTracksChange', {
    availableSubtitleTracks: player.availableSubtitleTracks,
  });
  const { subtitleTrack: nativaAtual } = useEvent(player, 'subtitleTrackChange', { subtitleTrack: player.subtitleTrack });
  const tempo = useEvent(player, 'timeUpdate');
  const [duracao, setDuracao] = useState(duracaoInicial);
  const [terminou, setTerminou] = useState(false);
  const atual = tempo?.currentTime ?? 0;

  const retomado = useRef(false);
  const ultimoTempo = useRef(inicio);
  const ultimaGravacao = useRef(inicio);
  const [aviso, setAviso] = useState<string | null>(null);

  // Painéis (como no player da TV): o vídeo encolhe e o painel fica embaixo (deitado: à direita).
  const [painel, setPainelBruto] = useState<Painel>(null);
  const setPainel = useCallback((novo: Painel) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setPainelBruto(novo);
  }, []);

  // Legendas
  const tamanhoLegenda = usePreferenciasPlayer((s) => s.tamanhoLegenda);
  const [legenda, setLegenda] = useState<Legenda>({ tipo: 'nenhuma' });
  const [carregandoLegenda, setCarregandoLegenda] = useState<string | null>(null);
  const [arquivos, setArquivos] = useState<FonteLegenda[]>([]);
  const [atraso, setAtraso] = useState(0);
  const todasExternas = useMemo(() => [...legendas, ...arquivos], [legendas, arquivos]);
  const externaAtiva = legenda.tipo === 'externa' ? legenda : null;
  const pedidoLegenda = useRef(0);
  /** A pessoa escolheu a legenda na mão: a escolha automática não mexe mais. */
  const escolheuNaMao = useRef(false);
  const videoCarregou = useRef(false);

  const usarExterna = useCallback(
    async (f: FonteLegenda, lembrar = true) => {
      const meu = ++pedidoLegenda.current;
      if (lembrar) escolheuNaMao.current = true;
      setCarregandoLegenda(f.id);
      try {
        const cues = await f.carregar();
        if (meu !== pedidoLegenda.current) return;
        trilhaNativa(player, null);
        intervaloDeTempo(player, 0.25);
        setLegenda({ tipo: 'externa', id: f.id, cues });
        if (lembrar && f.idioma) usePreferenciasPlayer.getState().definir({ idiomaLegenda: normalizarIdioma(f.idioma) });
      } catch (e) {
        if (meu === pedidoLegenda.current && lembrar) avisar('Não consegui abrir a legenda', mensagemDe(e));
      } finally {
        if (meu === pedidoLegenda.current) setCarregandoLegenda(null);
      }
    },
    [player],
  );

  const usarNativa = useCallback(
    (t: SubtitleTrack, lembrar = true) => {
      pedidoLegenda.current += 1;
      if (lembrar) escolheuNaMao.current = true;
      setCarregandoLegenda(null);
      intervaloDeTempo(player, 1);
      trilhaNativa(player, t);
      setLegenda({ tipo: 'nativa' });
      if (lembrar && t.language) usePreferenciasPlayer.getState().definir({ idiomaLegenda: normalizarIdioma(t.language) });
    },
    [player],
  );

  const desligarLegenda = useCallback(() => {
    pedidoLegenda.current += 1;
    escolheuNaMao.current = true;
    setCarregandoLegenda(null);
    intervaloDeTempo(player, 1);
    trilhaNativa(player, null);
    setLegenda({ tipo: 'nenhuma' });
    usePreferenciasPlayer.getState().definir({ idiomaLegenda: 'desligada' });
  }, [player]);

  async function abrirArquivoLegenda() {
    const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true }).catch(() => null);
    const a = r && !r.canceled ? r.assets?.[0] : undefined;
    if (!a) return;
    escolheuNaMao.current = true;
    if (!/\.(srt|vtt|txt)$/i.test(a.name)) {
      avisar('Formato não suportado', 'Escolha uma legenda .srt ou .vtt.');
      return;
    }
    const nova: FonteLegenda = {
      id: `arquivo-${Date.now()}`,
      rotulo: a.name.replace(/\.(srt|vtt|txt)$/i, ''),
      origem: `Arquivo do ${APARELHO}`,
      carregar: async () => legendaDosBytes(await lerBytes(a.uri)),
    };
    setArquivos((l) => [...l, nova]);
    await usarExterna(nova, false);
    onArquivoLegenda?.(a.uri, a.name);
  }

  /** Na primeira carga, liga sozinha a legenda no idioma que a pessoa usou da última vez. */
  const escolherSozinho = useCallback(
    (trilhas: SubtitleTrack[]) => {
      const pref = usePreferenciasPlayer.getState().idiomaLegenda;
      if (pref === 'desligada') {
        if (player.subtitleTrack) trilhaNativa(player, null);
        return;
      }
      const guardada = legendas.find((l) => l.automatica);
      if (guardada) {
        usarExterna(guardada, false);
        return;
      }
      if (!pref) return;
      const externa = legendas.find((l) => normalizarIdioma(l.idioma) === pref);
      if (externa) {
        usarExterna(externa, false);
        return;
      }
      const nativa = trilhas.find((t) => normalizarIdioma(t.language) === pref);
      if (nativa) usarNativa(nativa, false);
    },
    [legendas, player, usarExterna, usarNativa],
  );

  const gravar = (posicao: number) => {
    ultimaGravacao.current = posicao;
    aoMudar.current(posicao, player.duration || duracao, player.playing);
  };

  /** Vídeo carregado: duração, retomar de onde parou e legenda automática. Roda uma vez por vídeo. */
  function aoCarregarFonte(duration: number, availableSubtitleTracks: SubtitleTrack[] | undefined) {
    if (duration > 0) setDuracao(duration);
    // Retoma de onde parou (se não for praticamente o começo).
    if (!retomado.current) {
      retomado.current = true;
      if (inicio > 3 && (!duration || inicio < duration - 10)) {
        irPara(player, inicio);
        setAviso(`Continuando de ${formatarDuracao(inicio)}`);
      }
      onCarregou?.(inicio);
      videoCarregou.current = true;
      escolherSozinho(availableSubtitleTracks ?? []);
    }
  }

  useEventListener(player, 'sourceLoad', ({ duration, availableSubtitleTracks }) =>
    aoCarregarFonte(duration, availableSubtitleTracks),
  );
  // Na web (desktop) o expo-video não emite sourceLoad: o vídeo pronto para tocar faz o mesmo papel.
  useEventListener(player, 'statusChange', ({ status: novo }) => {
    if (Platform.OS === 'web' && novo === 'readyToPlay') aoCarregarFonte(player.duration, player.availableSubtitleTracks);
  });

  // Legendas que chegam depois do vídeo (ex.: add-ons de legenda) também podem ligar sozinhas.
  useEffect(() => {
    if (!legendas.length) return;
    const t = setTimeout(() => {
      if (videoCarregou.current && !escolheuNaMao.current && !player.subtitleTrack && pedidoLegenda.current === 0) {
        escolherSozinho(player.availableSubtitleTracks);
      }
    }, 0);
    return () => clearTimeout(t);
  }, [legendas, escolherSozinho, player]);

  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    ultimoTempo.current = currentTime;
    if (currentTime > 0.5) setTerminou(false);
    if (Math.abs(currentTime - ultimaGravacao.current) >= GRAVAR_A_CADA_S) gravar(currentTime);
  });

  useEventListener(player, 'playingChange', ({ isPlaying: tocando }) => {
    if (!tocando) gravar(ultimoTempo.current);
  });

  useEventListener(player, 'playToEnd', () => {
    gravar(player.duration || duracao);
    setTerminou(true);
    mostrarControles();
  });

  // Ao sair, grava a última posição conhecida (o player já pode ter sido liberado).
  useEffect(() => {
    return () => {
      aoMudar.current(ultimoTempo.current, 0, false);
    };
  }, []);

  // Some com o aviso "Continuando de…".
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 2500);
    return () => clearTimeout(t);
  }, [aviso]);

  // Controles: aparecem com um toque, somem sozinhos enquanto toca e ficam parados com o vídeo pausado.
  const [controles, setControles] = useState(true);
  const [mexeuEm, setMexeuEm] = useState(0);
  function mostrarControles() {
    setControles(true);
    setMexeuEm(Date.now());
  }
  const fixos = !isPlaying || status !== 'readyToPlay';
  useEffect(() => {
    if (!controles || fixos) return;
    const t = setTimeout(() => setControles(false), TEMPO_CONTROLES_MS);
    return () => clearTimeout(t);
  }, [controles, fixos, mexeuEm]);
  const visiveis = controles || fixos;
  const mouse = useMouseNoPlayer(mostrarControles, visiveis);

  const pular = (segundos: number) => {
    player.seekBy(segundos);
    mostrarControles();
  };
  const alternar = () => {
    if (isPlaying) player.pause();
    else {
      if (duracao && atual >= duracao - 0.5) irPara(player, 0);
      player.play();
    }
    mostrarControles();
  };

  // Fila: vídeo anterior e próximo.
  const indice = fila ? fila.itens.findIndex((i) => i.id === fila.atualId) : -1;
  const anterior = fila && indice > 0 ? fila.itens[indice - 1] : undefined;
  const proximo = fila && indice >= 0 ? fila.itens[indice + 1] : undefined;
  const irParaItem = (item?: ItemFila) => {
    if (item && fila) fila.onEscolher(item.id);
  };

  // Gestos no vídeo, como no player da TV: ← → trocam de vídeo (sem lista: pulam 10 s);
  // ↑ abre as informações; ↓ abre a lista. Com um painel aberto, deslizar no sentido contrário fecha.
  // (o plugin de worklets não aceita spread nestes objetos, então as opções vão por extenso)
  const paraEsquerda = useFlingGesture({
    runOnJS: true,
    disableReanimated: true,
    enabled: GESTOS_NO_VIDEO,
    direction: Directions.LEFT,
    onActivate: () => (fila ? irParaItem(proximo) : pular(PULO_S)),
  });
  const paraDireita = useFlingGesture({
    runOnJS: true,
    disableReanimated: true,
    enabled: GESTOS_NO_VIDEO,
    direction: Directions.RIGHT,
    onActivate: () => (fila ? irParaItem(anterior) : pular(-PULO_S)),
  });
  const paraCima = useFlingGesture({
    runOnJS: true,
    disableReanimated: true,
    enabled: GESTOS_NO_VIDEO,
    direction: Directions.UP,
    onActivate: () => setPainel(painel === 'lista' ? null : info ? 'info' : painel),
  });
  const paraBaixo = useFlingGesture({
    runOnJS: true,
    disableReanimated: true,
    enabled: GESTOS_NO_VIDEO,
    direction: Directions.DOWN,
    onActivate: () => setPainel(painel === 'info' ? null : fila ? 'lista' : painel),
  });
  const gestos = useSimultaneousGestures(paraEsquerda, paraDireita, paraCima, paraBaixo);

  // Teclado (computador): espaço/K pausa, ← → 10 s, N/P próximo e anterior, M som, ↑ ↓ volume, F tela cheia,
  // I informações, L lista, Esc fecha o painel ou o player.
  useAtalhos({
    ' ': alternar,
    k: alternar,
    arrowleft: () => pular(-PULO_S),
    arrowright: () => pular(PULO_S),
    n: () => irParaItem(proximo),
    p: () => irParaItem(anterior),
    m: () => {
      volume.alternarMudo();
      mostrarControles();
    },
    arrowup: () => {
      volume.subir();
      mostrarControles();
    },
    arrowdown: () => {
      volume.descer();
      mostrarControles();
    },
    ...(audio ? {} : { f: onGirar }),
    ...(info ? { i: () => setPainel(painel === 'info' ? null : 'info') } : {}),
    ...(fila ? { l: () => setPainel(painel === 'lista' ? null : 'lista') } : {}),
    escape: () => (painel ? setPainel(null) : router.back()),
  });

  const [larguraBarra, setLarguraBarra] = useState(0);
  const progresso = duracao > 0 ? Math.min(1, atual / duracao) : 0;

  if (status === 'error') {
    return (
      <SafeAreaView style={[styles.tela, styles.centro, { backgroundColor: tema.fundo }]}>
        <EmptyState
          icone="alert-circle-outline"
          titulo={titulo}
          texto={mensagemErro}
          acao={proximo ? { rotulo: `Próximo: ${proximo.titulo}`, onPress: () => irParaItem(proximo) } : { rotulo: 'Voltar', onPress: () => router.back() }}
        />
      </SafeAreaView>
    );
  }

  const carregando = status === 'loading' || status === 'idle';
  const fala = externaAtiva ? falaEm(externaAtiva.cues, atual - atraso) : undefined;
  const mostrarControlesNoVideo = visiveis && !painel;
  const tamanhoPainel = paisagem ? { width: Math.round(width * 0.42) } : { height: Math.round(height * 0.6) };
  const temLegendas = nativas.length > 0 || todasExternas.length > 0;
  const legendaLigada = legenda.tipo !== 'nenhuma' || !!nativaAtual;

  const opcoesExternas: OpcaoLegenda[] = todasExternas.map((f) => ({
    id: f.id,
    rotulo: f.rotulo,
    detalhe: f.origem,
    ativa: externaAtiva?.id === f.id,
    carregando: carregandoLegenda === f.id,
  }));

  return (
    <View style={[styles.tela, { flexDirection: paisagem ? 'row' : 'column' }]}>
      <StatusBar hidden={paisagem || (!visiveis && !painel)} style="light" />

      <GestureDetector gesture={gestos}>
        <View style={[styles.areaVideo, mouse.estilo]} onPointerMove={mouse.onPointerMove} onPointerDown={mouse.onPointerDown}>
          <VideoView player={player} style={styles.video} contentFit="contain" nativeControls={false} />

          {audio ? (
            <View style={[styles.cobrir, styles.centro, { gap: 16 }]} pointerEvents="none">
              <View style={styles.discoAudio}>
                <Ionicons name="musical-notes" size={64} color={cores.favorito} />
              </View>
              <Text style={styles.nomeAudio} numberOfLines={2}>{titulo}</Text>
            </View>
          ) : null}

          {/* Toque mostra ou esconde os controles; toque longo abre as informações. O clique do
              mouse só fecha o painel: no computador, os controles aparecem ao mexer o mouse. */}
          <Pressable
            style={[styles.cobrir, mouse.estiloFundo]}
            onPress={() =>
              painel
                ? setPainel(null)
                : mouse.foiCliqueDoMouse()
                  ? undefined
                  : visiveis && !fixos
                    ? setControles(false)
                    : mostrarControles()
            }
            onLongPress={info ? () => setPainel('info') : undefined}
            delayLongPress={450}
            accessibilityLabel={visiveis ? 'Esconder controles' : 'Mostrar controles'}
            accessibilityHint={info ? 'Toque e segure para ver as informações' : undefined}
          />

          {!audio && linkDaFonte ? <AvisoSemImagem url={linkDaFonte.url} titulo={titulo} headers={linkDaFonte.headers} /> : null}

          {fala ? (
            <View
              style={[styles.legenda, { bottom: mostrarControlesNoVideo ? (paisagem ? 96 : 110) : paisagem ? 24 : 36 }]}
              pointerEvents="none"
            >
              <Text
                style={[styles.legendaTexto, { fontSize: TAMANHOS_LEGENDA[tamanhoLegenda], lineHeight: TAMANHOS_LEGENDA[tamanhoLegenda] * 1.3 }]}
              >
                {fala.texto}
              </Text>
            </View>
          ) : null}

          {carregando ? (
            <View style={[styles.cobrir, styles.centro, { gap: 12 }]} pointerEvents="none">
              <ActivityIndicator size="large" color={cores.texto} />
              {!mostrarControlesNoVideo ? null : <Text style={styles.textoClaro}>Carregando {titulo}…</Text>}
            </View>
          ) : null}

          {aviso ? (
            <View style={styles.aviso} pointerEvents="none">
              <Text style={styles.avisoTexto}>{aviso}</Text>
            </View>
          ) : null}

          {mostrarControlesNoVideo ? (
            <>
              <Degrade lado="topo" />
              <Degrade lado="base" />

              {/* Topo: fechar, título, informações e lista */}
              <SafeAreaView style={styles.topo} edges={['top', 'left', 'right']} pointerEvents="box-none">
                <Botao icone="chevron-down" tamanho={26} rotulo="Fechar" onPress={() => router.back()} />
                <View style={{ flex: 1 }} pointerEvents="none">
                  <Text style={styles.titulo} numberOfLines={1}>{titulo}</Text>
                  {subtitulo ? (
                    <Text style={styles.subtitulo} numberOfLines={1}>{subtitulo}</Text>
                  ) : fila && fila.itens.length > 1 ? (
                    <Text style={styles.subtitulo} numberOfLines={1}>
                      {indice + 1} de {fila.itens.length} · {TROCAR_VIDEO}
                    </Text>
                  ) : null}
                </View>
                {info ? <Botao icone="information-circle-outline" rotulo="Informações" onPress={() => setPainel('info')} /> : null}
                {fila && fila.itens.length > 1 ? <Botao icone="list" rotulo={fila.titulo} onPress={() => setPainel('lista')} /> : null}
              </SafeAreaView>

              {/* Centro: anterior, −10 s, play/pause, +10 s, próximo */}
              {!carregando ? (
                <View style={[styles.cobrir, styles.centro, styles.meio]} pointerEvents="box-none">
                  {fila ? (
                    <Botao icone="play-skip-back" tamanho={24} rotulo="Vídeo anterior" onPress={() => irParaItem(anterior)} desativado={!anterior} />
                  ) : null}
                  <Botao icone="play-back" tamanho={28} rotulo={`Voltar ${PULO_S} segundos`} onPress={() => pular(-PULO_S)} texto="10" />
                  <Pressable
                    onPress={alternar}
                    style={({ pressed }) => [styles.play, pressed && { opacity: 0.7 }]}
                    accessibilityRole="button"
                    accessibilityLabel={isPlaying ? 'Pausar' : 'Tocar'}
                  >
                    <Ionicons name={isPlaying ? 'pause' : 'play'} size={40} color="#fff" style={!isPlaying && { marginLeft: 4 }} />
                  </Pressable>
                  <Botao icone="play-forward" tamanho={28} rotulo={`Avançar ${PULO_S} segundos`} onPress={() => pular(PULO_S)} texto="10" />
                  {fila ? (
                    <Botao icone="play-skip-forward" tamanho={24} rotulo="Próximo vídeo" onPress={() => irParaItem(proximo)} desativado={!proximo} />
                  ) : null}
                </View>
              ) : null}

              {terminou && aoTerminar ? (
                <View style={styles.proximo} pointerEvents="box-none">
                  <Pressable
                    onPress={aoTerminar.onPress}
                    style={({ pressed }) => [styles.proximoBotao, pressed && { opacity: 0.7 }]}
                    accessibilityRole="button"
                  >
                    <Ionicons name="play-skip-forward" size={18} color="#fff" />
                    <Text style={styles.proximoTexto}>{aoTerminar.rotulo}</Text>
                  </Pressable>
                </View>
              ) : null}

              {/* Base: barra de tempo, legendas, som e tela cheia */}
              <SafeAreaView style={styles.base} edges={['bottom', 'left', 'right']} pointerEvents="box-none">
                <View style={styles.linhaTempo}>
                  <Text style={styles.tempo}>{formatarDuracao(atual)}</Text>
                  <Pressable
                    style={styles.areaBarra}
                    onLayout={(e) => setLarguraBarra(e.nativeEvent.layout.width)}
                    onPress={(e) => {
                      const alvo = segundosNaBarra(e, larguraBarra, duracao);
                      if (alvo != null) irPara(player, alvo);
                      mostrarControles();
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
                  <Text style={styles.tempo}>{duracao ? `-${formatarDuracao(Math.max(0, duracao - atual))}` : '--:--'}</Text>
                </View>
                <View style={styles.linhaBase}>
                  {!audio ? <SeloQualidade rotulo={qualidade.rotuloAtual} semVersaoMenor={qualidade.semVersaoMenor} /> : null}
                  <View style={{ flex: 1 }} />
                  {!audio && qualidade.podeEscolher ? (
                    <Botao
                      icone="settings-outline"
                      rotulo="Qualidade"
                      onPress={() => {
                        mostrarControles();
                        qualidade.abrirMenu();
                      }}
                    />
                  ) : null}
                  {!audio ? (
                    <Botao
                      icone={legendaLigada ? 'chatbox-ellipses' : 'chatbox-ellipses-outline'}
                      cor={legendaLigada ? cores.destaque : '#fff'}
                      rotulo={temLegendas ? 'Legendas' : 'Legendas (abrir arquivo)'}
                      onPress={() => setPainel('legendas')}
                    />
                  ) : null}
                  <ControleVolume volume={volume} aoMexer={mostrarControles} />
                  {!audio ? (
                    <Botao
                      icone={telaCheia.icone}
                      rotulo={telaCheia.rotulo}
                      onPress={() => {
                        mostrarControles();
                        onGirar();
                      }}
                    />
                  ) : null}
                </View>
              </SafeAreaView>
            </>
          ) : null}
        </View>
      </GestureDetector>

      {painel ? (
        <SafeAreaView style={[styles.painel, tamanhoPainel]} edges={paisagem ? ['right', 'top', 'bottom'] : ['bottom', 'left', 'right']}>
          {painel === 'lista' && fila ? (
            <PainelLista
              titulo={fila.titulo}
              itens={fila.itens}
              atualId={fila.atualId}
              onEscolher={(id) => (id === fila.atualId ? setPainel(null) : fila.onEscolher(id))}
              onFechar={() => setPainel(null)}
            />
          ) : painel === 'info' && info ? (
            <PainelInfo info={info} onFechar={() => setPainel(null)} />
          ) : painel === 'legendas' ? (
            <PainelLegendas
              externas={opcoesExternas}
              nativas={nativas}
              nativaAtual={legenda.tipo === 'externa' ? null : nativaAtual}
              nenhuma={legenda.tipo === 'nenhuma' && !nativaAtual}
              onNenhuma={desligarLegenda}
              onExterna={(id) => {
                const f = todasExternas.find((x) => x.id === id);
                if (f) usarExterna(f);
              }}
              onNativa={(t) => usarNativa(t)}
              onArquivo={abrirArquivoLegenda}
              tamanho={tamanhoLegenda}
              onTamanho={(t) => usePreferenciasPlayer.getState().definir({ tamanhoLegenda: t })}
              atraso={atraso}
              onAtraso={setAtraso}
              mostrarAjustes={legenda.tipo === 'externa'}
              onFechar={() => setPainel(null)}
            />
          ) : null}
        </SafeAreaView>
      ) : null}
    </View>
  );
}

type BotaoProps = {
  icone: ComponentProps<typeof Ionicons>['name'];
  tamanho?: number;
  rotulo: string;
  onPress: () => void;
  texto?: string;
  cor?: string;
  desativado?: boolean;
};

function Botao({ icone, tamanho = 22, rotulo, onPress, texto, cor = '#fff', desativado }: BotaoProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={desativado}
      hitSlop={10}
      accessibilityLabel={rotulo}
      accessibilityRole="button"
      accessibilityState={{ disabled: desativado }}
      style={({ pressed }) => [styles.botao, (pressed || desativado) && { opacity: desativado ? 0.3 : 0.6 }]}
    >
      <Ionicons name={icone} size={tamanho} color={cor} />
      {texto ? <Text style={styles.botaoTexto}>{texto}</Text> : null}
    </Pressable>
  );
}

/** Link http(s) da fonte, para abrir num player externo (arquivos locais não entram). */
function linkHttp(fonte: VideoSource) {
  const url = typeof fonte === 'string' ? fonte : fonte && typeof fonte === 'object' ? fonte.uri : undefined;
  if (!url || !/^https?:\/\//i.test(url)) return null;
  return { url, headers: fonte && typeof fonte === 'object' ? fonte.headers : undefined };
}

const styles = StyleSheet.create({
  // Na web o <video> fica no tamanho natural (300x150) sem largura e altura explícitas.
  video: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  tela: { flex: 1, backgroundColor: '#000' },
  areaVideo: { flex: 1, overflow: 'hidden', backgroundColor: '#000' },
  painel: { backgroundColor: cores.superficie },
  centro: { alignItems: 'center', justifyContent: 'center' },
  cobrir: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  discoAudio: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: cores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nomeAudio: { color: cores.texto, fontSize: 18, fontWeight: '600', textAlign: 'center', paddingHorizontal: 32 },
  textoClaro: { color: cores.texto },
  topo: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingVertical: 8 },
  titulo: { color: '#fff', fontSize: 16, fontWeight: '700', textShadowColor: '#000', textShadowRadius: 4 },
  subtitulo: { color: '#d4d8de', fontSize: 12, textShadowColor: '#000', textShadowRadius: 4 },
  meio: { flexDirection: 'row', gap: 22 },
  botao: { alignItems: 'center', justifyContent: 'center', padding: 7, borderRadius: 30 },
  botaoTexto: { color: '#fff', fontSize: 11, fontWeight: '700', marginTop: -2 },
  play: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  base: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14, paddingBottom: 8, gap: 2 },
  linhaTempo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  linhaBase: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  areaBarra: { flex: 1, height: 32, justifyContent: 'center' },
  trilho: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  trilhoCheio: { height: 4, backgroundColor: cores.erro },
  bolinha: { position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: '#fff' },
  tempo: { color: '#fff', fontSize: 12, fontVariant: ['tabular-nums'], minWidth: 44, textAlign: 'center' },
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
  legenda: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  legendaTexto: {
    color: '#fff',
    fontWeight: '600',
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    textShadowColor: '#000',
    textShadowRadius: 3,
    overflow: 'hidden',
  },
  proximo: { position: 'absolute', right: 16, bottom: 96 },
  proximoBotao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: cores.destaque,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
  },
  proximoTexto: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
