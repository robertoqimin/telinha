// Qualidade do vídeo nos players: qual resolução está tocando, quais existem e o limite para
// economizar dados móveis.
//
// - Canais e links HLS com várias resoluções: o próprio player escolhe a versão (maxResolution),
//   no Android e no iPhone. No computador o expo-video não informa as versões.
// - Jellyfin: quem baixa a qualidade é o servidor (a tela passa as opções em `externa`).
// - Arquivos de uma resolução só: dá só para mostrar qual é.
import { useEvent, useEventListener } from 'expo';
import type { VideoPlayer, VideoSize, VideoTrack } from 'expo-video';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { rotuloDaAltura, rotuloResolucao } from '@telinha/core/qualidade';
import { mostrarOpcoes, type Opcao } from '../components/FolhaOpcoes';
import { useLimiteDeQualidade } from './useLimiteDeQualidade';

/** 'auto' segue o limite dos dados móveis; um número fixa a altura máxima. */
export type EscolhaQualidade = 'auto' | number;

/** Opções que vêm de fora do player (Jellyfin: o servidor converte para a altura pedida). */
export type QualidadeExterna = {
  /** Altura do original, quando se sabe. */
  original?: number;
  /** Alturas menores que o servidor consegue entregar. */
  alturas: number[];
  escolha: EscolhaQualidade;
  onEscolher: (escolha: EscolhaQualidade) => void;
};

// Fora do componente: a regra de hooks não deixa alterar o objeto devolvido por um hook.
function limitar(player: VideoPlayer, tamanho: VideoSize | null) {
  player.maxResolution = tamanho;
}

/** Limite por altura: a largura fica folgada para caber 16:9 (e um pouco mais). */
function tamanhoPara(altura: number): VideoSize {
  return { width: Math.ceil((altura * 16) / 9) + 16, height: altura };
}

function alturaDe(t: VideoTrack) {
  const { width, height } = t.size ?? { width: 0, height: 0 };
  return Math.min(width, height) || Math.max(width, height) || 0;
}

/** Na web o expo-video não informa a trilha: a resolução vem do próprio <video>. */
function tamanhoNaWeb(): VideoSize | null {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return null;
  const video = document.querySelector('video');
  return video && video.videoWidth ? { width: video.videoWidth, height: video.videoHeight } : null;
}

export function useQualidadeDoPlayer(player: VideoPlayer, externa?: QualidadeExterna) {
  const limite = useLimiteDeQualidade();
  const [trilhas, setTrilhas] = useState<VideoTrack[]>(() => player.availableVideoTracks ?? []);
  const [escolha, setEscolha] = useState<EscolhaQualidade>('auto');
  const { videoTrack } = useEvent(player, 'videoTrackChange', { videoTrack: player.videoTrack ?? null });
  const [tamanhoWeb, setTamanhoWeb] = useState<VideoSize | null>(null);

  useEventListener(player, 'sourceLoad', ({ availableVideoTracks }) => setTrilhas(availableVideoTracks ?? []));
  // Na web: o tamanho do <video> pode mudar no meio (troca de versão), então confere de tempos em tempos.
  useEventListener(player, 'timeUpdate', () => {
    const t = tamanhoNaWeb();
    if (t && (t.width !== tamanhoWeb?.width || t.height !== tamanhoWeb?.height)) setTamanhoWeb(t);
  });

  // Alturas diferentes entre as versões (do maior para o menor).
  const alturas = [...new Set(trilhas.map(alturaDe).filter((a) => a > 0))].sort((a, b) => b - a);
  const temVersoes = !externa && alturas.length > 1;

  // Limite efetivo para o player escolher a versão: a escolha da pessoa ou o dos dados móveis.
  const alturaMaxima = escolha === 'auto' ? limite.altura : escolha;
  useEffect(() => {
    if (externa || Platform.OS === 'web') return;
    limitar(player, alturaMaxima ? tamanhoPara(alturaMaxima) : null);
  }, [player, alturaMaxima, externa]);

  const tamanhoAtual = videoTrack?.size?.width ? videoTrack.size : tamanhoWeb;
  const rotuloAtual = tamanhoAtual ? rotuloResolucao(tamanhoAtual.width, tamanhoAtual.height) : undefined;

  // Nos dados móveis, acima do limite e sem versão menor para trocar: a pessoa fica sabendo.
  const alturaAtual = tamanhoAtual ? Math.min(tamanhoAtual.width, tamanhoAtual.height) : 0;
  const temMenor = externa ? externa.alturas.length > 0 : alturas.some((a) => a < alturaAtual);
  const semVersaoMenor = !!limite.altura && alturaAtual > limite.altura * 1.06 && !temMenor;

  const podeEscolher = externa ? externa.alturas.length > 0 : temVersoes;
  const escolhaAtual = externa ? externa.escolha : escolha;

  const abrirMenu = useCallback(() => {
    const escolher = (e: EscolhaQualidade) => (externa ? externa.onEscolher(e) : setEscolha(e));
    const marcada = (e: EscolhaQualidade) => (escolhaAtual === e ? ('checkmark-circle' as const) : ('ellipse-outline' as const));
    const automatico = limite.altura
      ? `Dados móveis: até ${rotuloDaAltura(limite.altura)}, para economizar internet.`
      : limite.dadosMoveis
        ? 'Dados móveis sem limite (mude em Ajustes → Player).'
        : 'A melhor que a conexão aguenta.';
    const opcoes: Opcao[] = [
      {
        texto: escolhaAtual === 'auto' && rotuloAtual ? `Automático (${rotuloAtual})` : 'Automático',
        descricao: automatico,
        icone: marcada('auto'),
        acao: () => escolher('auto'),
      },
    ];
    const lista = externa ? externa.alturas : alturas;
    if (externa?.original) {
      opcoes.push({
        texto: `Original (${rotuloDaAltura(externa.original)})`,
        descricao: 'Sem converter: gasta mais internet.',
        icone: marcada(externa.original),
        acao: () => escolher(externa.original!),
      });
    }
    for (const a of lista) {
      opcoes.push({ texto: rotuloDaAltura(a), icone: marcada(a), acao: () => escolher(a) });
    }
    mostrarOpcoes('Qualidade', opcoes);
  }, [alturas, escolhaAtual, externa, limite.altura, limite.dadosMoveis, rotuloAtual]);

  return {
    /** Resolução que está tocando ("1080p", "4K"…), quando se sabe. */
    rotuloAtual,
    /** Há versões para escolher: mostra o ⚙. */
    podeEscolher,
    /** Nos dados móveis, acima do limite, e não há versão menor. */
    semVersaoMenor,
    abrirMenu,
  };
}
