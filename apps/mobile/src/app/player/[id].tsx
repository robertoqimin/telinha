import Ionicons from '@expo/vector-icons/Ionicons';
import { useEvent, useEventListener } from 'expo';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoPlayer, VideoSource, VideoView } from 'expo-video';
import { ComponentProps, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, LayoutAnimation, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Pressionavel as Pressable } from '../../components/Pressionavel';
import { Directions, GestureDetector, useFlingGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvisoSemImagem } from '../../components/AvisoSemImagem';
import { Degrade } from '../../components/Degrade';
import { segundosNaBarra } from '../../posicaoNaBarra';
import { ChannelLogo } from '../../components/ChannelLogo';
import { EmptyState } from '../../components/EmptyState';
import { ListaCanaisPainel } from '../../components/ListaCanaisPainel';
import { InfoCanal } from '../../components/MenuCanal';
import { useCanais, useReservas } from '../../hooks/useCanais';
import { GESTOS_NO_VIDEO, useMouseNoPlayer } from '../../hooks/useMouseNoPlayer';
import { usePausarForaDeFoco } from '../../hooks/usePausarForaDeFoco';
import { useComecarTocando } from '../../hooks/useComecarTocando';
import { useVolume } from '../../hooks/useVolume';
import { useQualidadeDoPlayer } from '../../hooks/useQualidadeDoPlayer';
import { SeloQualidade } from '../../components/SeloQualidade';
import { useHlsReserva } from '../../hooks/useHlsReserva';
import { ControleVolume } from '../../components/ControleVolume';
import { useBotaoTelaCheia, useRotacaoDoPlayer } from '../../hooks/useRotacaoDoPlayer';
import { formatarDuracao } from '../../store/biblioteca';
import { useAgoraPassando } from '../../store/epg';
import { useEhFavorito, useFavoritos } from '../../store/favoritos';
import { useHistorico } from '../../store/historico';
import { usePlaylists } from '../../store/playlists';
import { useStatus } from '../../store/status';
import { escuro as cores, useTemaAtual } from '../../theme';
import { Channel } from '@telinha/core/types';
import { TROCAR } from '../../textos';
import { useAtalhos } from '../../hooks/useAtalhos';

/** Tempo até os controles sumirem enquanto o vídeo toca. */
const TEMPO_CONTROLES_MS = 3500;
/** Pausado por mais tempo que isso, um canal ao vivo volta para o momento atual ao continuar. */
const VOLTAR_AO_VIVO_APOS_MS = 10_000;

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
  const filaCanais = useMemo(() => {
    const porId = new Map(canais.map((c) => [c.id, c]));
    return fila.map((i) => porId.get(i)).filter((c): c is Channel => !!c);
  }, [fila, canais]);

  // Painel embaixo do vídeo (deitado: à direita): informações do canal (deslizar ↑) ou lista de canais (deslizar ↓).
  // Fica aqui para continuar aberto ao trocar de canal.
  const [painel, setPainel] = useState<Painel>(null);
  const mudarPainel = useCallback((novo: Painel) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setPainel(novo);
  }, []);

  // Fica aqui (e não no Player) para a trava da tela cheia continuar ao trocar de canal.
  const { width, height } = useWindowDimensions();
  const girarTela = useRotacaoDoPlayer(width > height);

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
      onGirar={girarTela}
      painel={painel}
      onPainel={mudarPainel}
      filaCanais={filaCanais}
      onEscolher={(c) => router.setParams({ id: c.id })}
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
  /** Botão de tela cheia: deita ou levanta o vídeo. */
  onGirar: () => void;
  painel: Painel;
  onPainel: (painel: Painel) => void;
  filaCanais: Channel[];
  onEscolher: (canal: Channel) => void;
};

type Painel = 'info' | 'canais' | null;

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

// Fora do componente: a regra de hooks não deixa alterar o objeto devolvido por um hook.
function irPara(player: VideoPlayer, segundos: number) {
  // Um valor não finito derruba o <video> da web ("non-finite"); melhor não pular.
  if (Number.isFinite(segundos)) player.currentTime = Math.max(0, segundos);
}

function Player({
  canal,
  reservas,
  posicao,
  total,
  onProximo,
  onAnterior,
  onGirar,
  painel,
  onPainel,
  filaCanais,
  onEscolher,
}: PlayerProps) {
  const { width, height } = useWindowDimensions();
  const paisagem = width > height;
  const telaCheia = useBotaoTelaCheia(paisagem);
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
    p.timeUpdateEventInterval = 1;
    p.play();
  });
  useComecarTocando(player);
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const volume = useVolume(player);
  // Resolução que está tocando e, nos canais com várias versões, o menu de qualidade.
  const qualidade = useQualidadeDoPlayer(player);
  const tempo = useEvent(player, 'timeUpdate');
  usePausarForaDeFoco(player);

  // Canais IPTV quase sempre são ao vivo; só depois de carregar dá para saber se é um vídeo gravado.
  const [aoVivo, setAoVivo] = useState(true);
  const [duracao, setDuracao] = useState(0);
  const pausadoEm = useRef<number | null>(null);

  // Link reserva: o mesmo canal em outra lista (ou outro feed) assume.
  function irParaReserva() {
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

  // Plano B do desktop (hls.js) para canais que o player não mostra, como HEVC em .ts: entra
  // sozinho quando o canal toca só o som, ou quando o link dá erro. Se nem ele der conta, segue o
  // caminho de antes: com erro, o link reserva; com "só som", volta o som e o aviso de sempre.
  const hlsPorErro = useRef(false);
  const hls = useHlsReserva(fonte.url, fonte.headers, () => {
    if (hlsPorErro.current) {
      hlsPorErro.current = false;
      useStatus.getState().marcar(fonteAtual.current.id, 'fora-do-ar');
      irParaReserva();
      return;
    }
    player.replace(fonteDo(fonteAtual.current, canal.nome));
    player.play();
  });
  const hlsNoComando = hls.estado === 'tentando' || hls.estado === 'tocando';

  // Reage só a mudanças reais de status (um efeito rodaria de novo ao trocar de fonte).
  useEventListener(player, 'statusChange', ({ status: novo }) => {
    const atualFonte = fonteAtual.current;
    if (novo === 'readyToPlay') {
      setAoVivo(player.isLive || !Number.isFinite(player.duration) || player.duration <= 0);
      setDuracao(Number.isFinite(player.duration) ? player.duration : 0);
      useStatus.getState().marcar(atualFonte.id, 'no-ar');
      // Entra em "Continuar assistindo" quando o canal realmente começa a tocar.
      if (!registrado.current) {
        registrado.current = true;
        useHistorico.getState().registrar('canal', canal.id);
      }
    }
    if (novo === 'error') {
      // Com o hls.js no comando, os erros são dele: ele mesmo tenta de novo ou desiste.
      if (hlsNoComando) return;
      if (hls.tentar()) {
        hlsPorErro.current = true;
        return;
      }
      useStatus.getState().marcar(atualFonte.id, 'fora-do-ar');
      irParaReserva();
    }
  });

  // Controles: aparecem com um toque e somem sozinhos enquanto o vídeo toca.
  const [controles, setControles] = useState(true);
  const [mexeuEm, setMexeuEm] = useState(0);
  const mostrarControles = () => {
    setControles(true);
    setMexeuEm(Date.now());
  };
  const fixos = !isPlaying || status !== 'readyToPlay';
  useEffect(() => {
    if (!controles || fixos) return;
    const t = setTimeout(() => setControles(false), TEMPO_CONTROLES_MS);
    return () => clearTimeout(t);
  }, [controles, fixos, mexeuEm]);
  const visiveis = controles || fixos;
  const mouse = useMouseNoPlayer(mostrarControles, visiveis);

  function alternarPlay() {
    mostrarControles();
    if (isPlaying) {
      pausadoEm.current = Date.now();
      player.pause();
      return;
    }
    // Ao vivo, depois de muito tempo pausado, volta para o momento atual da transmissão. Com o
    // hls.js tocando, recarregar o link tiraria o vídeo dele; ele mesmo segue a transmissão.
    if (aoVivo && !hlsNoComando && pausadoEm.current && Date.now() - pausadoEm.current > VOLTAR_AO_VIVO_APOS_MS) {
      player.replace(fonteDo(fonteAtual.current, canal.nome));
    }
    pausadoEm.current = null;
    player.play();
  }

  function girar() {
    mostrarControles();
    onGirar();
  }

  // Gestos no vídeo: ← → trocam de canal; ↑ abre as informações do canal; ↓ abre a lista de canais.
  // Com um painel aberto, deslizar no sentido contrário fecha.
  // (o plugin de worklets não aceita spread nestes objetos, então as opções vão por extenso)
  const paraEsquerda = useFlingGesture({
    runOnJS: true,
    disableReanimated: true,
    enabled: GESTOS_NO_VIDEO,
    direction: Directions.LEFT,
    onActivate: onProximo,
  });
  const paraDireita = useFlingGesture({
    runOnJS: true,
    disableReanimated: true,
    enabled: GESTOS_NO_VIDEO,
    direction: Directions.RIGHT,
    onActivate: onAnterior,
  });
  const paraCima = useFlingGesture({
    runOnJS: true,
    disableReanimated: true,
    enabled: GESTOS_NO_VIDEO,
    direction: Directions.UP,
    onActivate: () => onPainel(painel === 'canais' ? null : 'info'),
  });
  const paraBaixo = useFlingGesture({
    runOnJS: true,
    disableReanimated: true,
    enabled: GESTOS_NO_VIDEO,
    direction: Directions.DOWN,
    onActivate: () => onPainel(painel === 'info' ? null : 'canais'),
  });
  const gestos = useSimultaneousGestures(paraEsquerda, paraDireita, paraCima, paraBaixo);

  // Teclado (computador): espaço/K pausa, ← → trocam de canal, M som, ↑ ↓ volume, F tela cheia,
  // I informações, L lista de canais, Esc fecha o painel ou o player.
  useAtalhos({
    ' ': alternarPlay,
    k: alternarPlay,
    arrowleft: onAnterior,
    arrowright: onProximo,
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
    f: girar,
    i: () => onPainel(painel === 'info' ? null : 'info'),
    l: () => onPainel(painel === 'canais' ? null : 'canais'),
    escape: () => (painel ? onPainel(null) : router.back()),
  });

  // Toque longo no vídeo (ou o ícone de calendário): informações e programação do canal.
  const abrirProgramacao = () => onPainel('info');

  function tentarDeNovo() {
    hls.recomecar();
    hlsPorErro.current = false;
    tentativa.current = 0;
    fonteAtual.current = canal;
    setFonte(canal);
    setSemMaisReservas(false);
    player.replace(fonteDo(canal, canal.nome));
    player.play();
  }

  const carregando = status === 'loading' || status === 'idle' || (status === 'error' && !semMaisReservas);
  const atualSeg = tempo?.currentTime ?? 0;
  const progresso = duracao > 0 ? Math.min(1, atualSeg / duracao) : 0;
  const [larguraBarra, setLarguraBarra] = useState(0);

  // Com um painel aberto, o vídeo encolhe para o espaço que sobra: fica em cima (deitado: à esquerda).
  const tamanhoPainel = paisagem ? { width: Math.round(width * 0.42) } : { height: Math.round(height * 0.6) };
  const mostrarControlesNoVideo = visiveis && !painel;

  return (
    <View style={[styles.tela, { flexDirection: paisagem ? 'row' : 'column' }]}>
      <StatusBar hidden={paisagem || (!visiveis && !painel)} style="light" />

      <GestureDetector gesture={gestos}>
        <View style={[styles.areaVideo, mouse.estilo]} onPointerMove={mouse.onPointerMove} onPointerDown={mouse.onPointerDown}>
          <VideoView player={player} style={styles.video} contentFit="contain" nativeControls={false} />

          {/* Fundo que recebe o toque (mostra/esconde) e o toque longo (programação). O clique do
              mouse só fecha o painel: no computador, os controles aparecem ao mexer o mouse. */}
          <Pressable
            style={[StyleSheet.absoluteFill, mouse.estiloFundo]}
            onPress={() =>
              painel
                ? onPainel(null)
                : mouse.foiCliqueDoMouse()
                  ? undefined
                  : visiveis && !fixos
                    ? setControles(false)
                    : mostrarControles()
            }
            onLongPress={abrirProgramacao}
            delayLongPress={450}
            accessibilityLabel={visiveis ? 'Esconder controles' : 'Mostrar controles'}
            accessibilityHint="Toque e segure para ver a programação"
          />

          {carregando && (
            <View style={styles.sobreposicao} pointerEvents="none">
              <ChannelLogo uri={canal.logo} tamanho={72} />
              <ActivityIndicator size="large" color={cores.texto} />
              <Text style={styles.textoClaro}>
                {usandoReserva || status === 'error' ? 'Tentando link reserva…' : `Carregando ${canal.nome}…`}
              </Text>
            </View>
          )}

          {!hlsNoComando ? <AvisoSemImagem url={fonte.url} titulo={canal.nome} headers={fonte.headers} /> : null}

          {mostrarControlesNoVideo && !semMaisReservas && (
            <>
              <Degrade lado="topo" />
              <Degrade lado="base" />

              {/* Topo: fechar, canal, programação e favorito */}
              <SafeAreaView style={styles.topo} edges={['top', 'left', 'right']} pointerEvents="box-none">
                <Botao icone="chevron-down" rotulo="Fechar player" onPress={() => router.back()} />
                <View style={styles.canal} pointerEvents="none">
                  <ChannelLogo uri={canal.logo} tamanho={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.titulo} numberOfLines={1}>{canal.nome}</Text>
                    {usandoReserva && status === 'readyToPlay' ? (
                      <Text style={styles.reserva} numberOfLines={1}>
                        Link reserva{listaDaReserva ? ` · ${listaDaReserva}` : ''}
                      </Text>
                    ) : total > 1 ? (
                      <Text style={styles.subtitulo} numberOfLines={1}>
                        {posicao + 1} de {total} · {TROCAR}
                      </Text>
                    ) : null}
                  </View>
                </View>
                {qualidade.podeEscolher ? (
                  <Botao
                    icone="settings-outline"
                    rotulo="Qualidade"
                    onPress={() => {
                      mostrarControles();
                      qualidade.abrirMenu();
                    }}
                  />
                ) : null}
                <Botao icone="calendar-outline" rotulo="Programação e informações do canal" onPress={abrirProgramacao} />
                <Botao
                  icone={favorito ? 'star' : 'star-outline'}
                  cor={favorito ? cores.favorito : '#fff'}
                  rotulo={favorito ? 'Remover dos favoritos' : 'Favoritar'}
                  onPress={() => {
                    mostrarControles();
                    useFavoritos.getState().alternar(canal.id);
                  }}
                />
              </SafeAreaView>

              {/* Centro: canal anterior, play/pause, próximo canal */}
              {!carregando && (
                <View style={styles.centro} pointerEvents="box-none">
                  {total > 1 ? <Botao icone="play-skip-back" tamanho={30} rotulo="Canal anterior" onPress={onAnterior} grande /> : null}
                  <Pressable
                    onPress={alternarPlay}
                    style={({ pressed }) => [styles.play, pressed && { opacity: 0.7 }]}
                    accessibilityRole="button"
                    accessibilityLabel={isPlaying ? 'Pausar' : 'Continuar'}
                  >
                    <Ionicons name={isPlaying ? 'pause' : 'play'} size={40} color="#fff" style={!isPlaying && { marginLeft: 4 }} />
                  </Pressable>
                  {total > 1 ? <Botao icone="play-skip-forward" tamanho={30} rotulo="Próximo canal" onPress={onProximo} grande /> : null}
                </View>
              )}

              {/* Base: AO VIVO (ou a barra de um vídeo gravado), programa atual, som e girar */}
              <SafeAreaView style={styles.base} edges={['bottom', 'left', 'right']} pointerEvents="box-none">
                {!aoVivo && duracao > 0 ? (
                  <View style={styles.linhaTempo}>
                    <Text style={styles.tempo}>{formatarDuracao(atualSeg)}</Text>
                    <Pressable
                      style={styles.areaBarra}
                      onLayout={(e) => setLarguraBarra(e.nativeEvent.layout.width)}
                      onPress={(e) => {
                        mostrarControles();
                        const alvo = segundosNaBarra(e, larguraBarra, duracao);
                        if (alvo != null) irPara(player, alvo);
                      }}
                      accessibilityRole="adjustable"
                      accessibilityLabel={`Posição ${formatarDuracao(atualSeg)} de ${formatarDuracao(duracao)}`}
                    >
                      <View style={styles.trilho}>
                        <View style={[styles.trilhoCheio, { width: `${progresso * 100}%` }]} />
                      </View>
                    </Pressable>
                    <Text style={styles.tempo}>{formatarDuracao(duracao)}</Text>
                  </View>
                ) : null}
                <View style={styles.linhaBase}>
                  {aoVivo ? (
                    <View
                      style={[styles.aoVivo, !isPlaying && styles.aoVivoPausado]}
                      accessibilityLabel={isPlaying ? 'Ao vivo' : 'Ao vivo, pausado'}
                    >
                      <View style={styles.pontoVivo} />
                      <Text style={styles.aoVivoTexto}>AO VIVO</Text>
                    </View>
                  ) : null}
                  <SeloQualidade rotulo={qualidade.rotuloAtual} semVersaoMenor={qualidade.semVersaoMenor} />
                  <Text style={styles.agora} numberOfLines={1}>
                    {atual ? (
                      <>
                        <Text style={{ color: cores.noAr, fontWeight: '600' }}>Agora: </Text>
                        {atual.titulo}
                        <Text style={styles.ate}> · até {hora(atual.fim)}</Text>
                      </>
                    ) : proximo ? (
                      `Às ${hora(proximo.inicio)}: ${proximo.titulo}`
                    ) : (
                      ''
                    )}
                  </Text>
                  <ControleVolume volume={volume} aoMexer={mostrarControles} />
                  <Botao
                    icone={telaCheia.icone}
                    rotulo={telaCheia.rotulo}
                    onPress={girar}
                  />
                </View>
              </SafeAreaView>
            </>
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
              <Pressable onPress={() => router.back()} hitSlop={12} style={{ marginTop: 8 }}>
                <Text style={styles.link}>Voltar</Text>
              </Pressable>
            </View>
          )}

        </View>
      </GestureDetector>

      {painel === 'canais' && (
        <SafeAreaView style={[styles.painel, tamanhoPainel]} edges={paisagem ? ['right', 'top', 'bottom'] : ['bottom', 'left', 'right']}>
          <ListaCanaisPainel
            canais={filaCanais}
            atualId={canal.id}
            onEscolher={(c) => (c.id === canal.id ? onPainel(null) : onEscolher(c))}
            onFechar={() => onPainel(null)}
          />
        </SafeAreaView>
      )}

      {painel === 'info' && (
        <SafeAreaView
          style={[styles.painel, styles.painelInfo, tamanhoPainel]}
          edges={paisagem ? ['right', 'top', 'bottom'] : ['bottom', 'left', 'right']}
        >
          <InfoCanal canal={canal} fechar={() => onPainel(null)} />
        </SafeAreaView>
      )}
    </View>
  );
}

type Icone = ComponentProps<typeof Ionicons>['name'];

function Botao({
  icone,
  rotulo,
  onPress,
  cor = '#fff',
  tamanho = 22,
  grande,
}: {
  icone: Icone;
  rotulo: string;
  onPress: () => void;
  cor?: string;
  tamanho?: number;
  grande?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      style={({ pressed }) => [grande ? styles.botaoGrande : styles.botaoRedondo, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
    >
      <Ionicons name={icone} size={tamanho} color={cor} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Na web o <video> fica no tamanho natural (300x150) sem largura e altura explícitas.
  video: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  tela: { flex: 1, backgroundColor: '#000' },
  areaVideo: { flex: 1, overflow: 'hidden', backgroundColor: '#000' },
  painel: { backgroundColor: cores.superficie },
  painelInfo: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 10 },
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
  link: { color: cores.textoSecundario, fontWeight: '600' },
  topo: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  canal: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 4 },
  botaoRedondo: { padding: 7, borderRadius: 20 },
  botaoGrande: { padding: 12, borderRadius: 30, backgroundColor: 'rgba(0,0,0,0.35)' },
  titulo: { color: '#fff', fontSize: 16, fontWeight: '700', textShadowColor: '#000', textShadowRadius: 4 },
  subtitulo: { color: '#d4d8de', fontSize: 12, textShadowColor: '#000', textShadowRadius: 4 },
  reserva: { color: cores.favorito, fontSize: 11, fontWeight: '600', marginTop: 2 },
  centro: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 36,
  },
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
  base: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14, paddingBottom: 8, gap: 6 },
  linhaBase: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  aoVivo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: cores.erro,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  aoVivoPausado: { backgroundColor: 'rgba(255,255,255,0.22)' },
  pontoVivo: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#fff' },
  aoVivoTexto: { color: '#fff', fontSize: 12, fontWeight: '800', letterSpacing: 0.8 },
  agora: { flex: 1, color: '#fff', fontSize: 13, marginLeft: 4, textShadowColor: '#000', textShadowRadius: 4 },
  ate: { color: '#c3c8cf' },
  linhaTempo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tempo: { color: '#fff', fontSize: 12, fontVariant: ['tabular-nums'], minWidth: 40, textAlign: 'center' },
  areaBarra: { flex: 1, paddingVertical: 10 },
  trilho: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  trilhoCheio: { height: 4, backgroundColor: cores.erro },
});
