import { router, useLocalSearchParams } from 'expo-router';
import { VideoSource } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '../../components/EmptyState';
import { FonteLegenda, ItemFila, ReprodutorVideo } from '../../components/ReprodutorVideo';
import { useCarregar } from '../../hooks/useCarregar';
import { useLimiteDeQualidade } from '../../hooks/useLimiteDeQualidade';
import type { EscolhaQualidade, QualidadeExterna } from '../../hooks/useQualidadeDoPlayer';
import { ALTURAS_PADRAO, bitrateParaAltura } from '@telinha/core/qualidade';
import { useRotacaoDoPlayer } from '../../hooks/useRotacaoDoPlayer';
import { baixarLegenda, nomeDoIdioma } from '@telinha/core/sources/legendas';
import { formatarDuracao } from '../../store/biblioteca';
import * as jf from '@telinha/core/sources/jellyfin';
import { useContinuar } from '../../store/continuar';
import { useFontes, useServidor } from '../../store/fontes';
import { useTemaAtual } from '../../theme';
import { APARELHO } from '../../textos';

/** De quanto em quanto tempo o servidor fica sabendo da posição. */
const INFORMAR_A_CADA_S = 10;

type Preparado = {
  item: jf.ItemJellyfin;
  reproducao: jf.Reproducao;
  fonte: VideoSource;
  proximo?: jf.ItemJellyfin;
  /** Episódios da mesma série, para trocar pelo painel. */
  episodios: jf.ItemJellyfin[];
};

/**
 * "Continuar assistindo" (Início e Biblioteca): guarda a série com o episódio atual.
 * No fim do episódio, passa para o próximo; no fim da série ou do filme, sai da lista.
 */
function lembrarNaContinuar(s: jf.ServidorJellyfin, item: jf.ItemJellyfin, proximo: jf.ItemJellyfin | undefined, posicao: number, duracao: number) {
  const perto = duracao > 0 && posicao > duracao - 30;
  if (perto && item.Type === 'Episode') {
    if (proximo) useContinuar.getState().registrar(jf.paraContinuar(s, proximo, 0, jf.ticksParaSegundos(proximo.RunTimeTicks)));
    else useContinuar.getState().remover(`${s.id}|${item.SeriesId ?? item.Id}`);
    return;
  }
  if (posicao < 5) return;
  useContinuar.getState().registrar(jf.paraContinuar(s, item, posicao, duracao));
}

async function preparar(s: jf.ServidorJellyfin, deviceId: string, id: string, limiteBitrate?: number): Promise<Preparado> {
  const [item, reproducao] = await Promise.all([
    jf.item(s, deviceId, id),
    jf.prepararReproducao(s, deviceId, id, 0, limiteBitrate),
  ]);
  let proximo: jf.ItemJellyfin | undefined;
  let episodios: jf.ItemJellyfin[] = [];
  if (item.Type === 'Episode' && item.SeriesId) {
    // O episódio seguinte da mesma série (pode ser de outra temporada).
    episodios = await jf.episodios(s, deviceId, item.SeriesId).catch(() => []);
    const i = episodios.findIndex((e) => e.Id === item.Id);
    if (i >= 0) proximo = episodios[i + 1];
  }
  const titulo = item.Type === 'Episode' ? [item.SeriesName, jf.rotuloEpisodio(item), item.Name].filter(Boolean).join(' · ') : item.Name;
  return {
    item,
    reproducao,
    proximo,
    episodios,
    fonte: {
      uri: reproducao.uri,
      contentType: reproducao.hls ? 'hls' : 'auto',
      metadata: { title: titulo, artwork: jf.poster(s, item, 600) },
    },
  };
}

export default function AssistirJellyfin() {
  const tema = useTemaAtual();
  const { servidor: servidorId, id } = useLocalSearchParams<{ servidor: string; id: string }>();
  const servidor = useServidor(servidorId);
  const deviceId = useFontes((s) => s.deviceId);
  // Fica aqui (e não no player) para a tela cheia continuar ao trocar de episódio.
  const { width, height } = useWindowDimensions();
  const girar = useRotacaoDoPlayer(width > height);

  // Qualidade: nos dados móveis o limite entra sozinho; no menu ⚙ a pessoa fixa outra. Quem
  // baixa a qualidade é o servidor, convertendo o vídeo para caber no bitrate pedido.
  const limite = useLimiteDeQualidade();
  const [escolha, setEscolha] = useState<EscolhaQualidade | 'original'>('auto');
  const limiteBitrate =
    escolha === 'original'
      ? undefined
      : escolha === 'auto'
        ? limite.altura
          ? bitrateParaAltura(limite.altura)
          : undefined
        : bitrateParaAltura(escolha);
  // Onde estava: ao trocar de qualidade no menu, o vídeo novo continua do mesmo ponto.
  const posicao = useRef<{ id: string; segundos: number } | null>(null);
  const [continuarDe, setContinuarDe] = useState<{ id: string; segundos: number } | null>(null);

  const { dados, erro, carregando } = useCarregar(
    servidor ? () => preparar(servidor, deviceId, id, limiteBitrate) : null,
    [servidor, deviceId, id, limiteBitrate],
  );
  const alturaOriginal = dados?.reproducao.altura;

  if (!servidor || !dados) {
    return (
      <SafeAreaView style={[styles.tela, { backgroundColor: tema.fundo }]}>
        {carregando ? (
          <ActivityIndicator style={{ flex: 1 }} size="large" color={tema.texto} />
        ) : (
          <EmptyState
            icone="alert-circle-outline"
            titulo={servidor ? 'Não consegui tocar' : 'Servidor não encontrado'}
            texto={erro}
            acao={{ rotulo: 'Voltar', onPress: () => router.back() }}
          />
        )}
      </SafeAreaView>
    );
  }
  const qualidade: QualidadeExterna = {
    original: alturaOriginal,
    // Só o que é menor que o original (e não tão pequeno a ponto de ficar ilegível).
    alturas: ALTURAS_PADRAO.filter((a) => a >= 360 && (!alturaOriginal || a < alturaOriginal * 0.95)),
    escolha: escolha === 'original' ? (alturaOriginal ?? 'auto') : escolha,
    onEscolher: (e) => {
      setContinuarDe(posicao.current);
      setEscolha(e !== 'auto' && alturaOriginal && e >= alturaOriginal ? 'original' : e);
    },
  };
  return (
    <Sessao
      key={`${dados.item.Id}|${limiteBitrate ?? 'original'}`}
      servidor={servidor}
      deviceId={deviceId}
      dados={dados}
      onGirar={girar}
      qualidade={qualidade}
      continuarDe={continuarDe?.id === dados.item.Id ? continuarDe.segundos : undefined}
      aoAndar={(segundos) => {
        posicao.current = { id: dados.item.Id, segundos };
      }}
    />
  );
}

function Sessao({
  servidor,
  deviceId,
  dados,
  onGirar,
  qualidade,
  continuarDe,
  aoAndar,
}: {
  servidor: jf.ServidorJellyfin;
  deviceId: string;
  dados: Preparado;
  onGirar: () => void;
  qualidade: QualidadeExterna;
  /** Posição de onde continuar ao trocar de qualidade no meio do vídeo. */
  continuarDe?: number;
  aoAndar: (segundos: number) => void;
}) {
  const { item, reproducao, fonte, proximo, episodios } = dados;
  const salvo = item.UserData?.Played ? 0 : jf.ticksParaSegundos(item.UserData?.PlaybackPositionTicks);
  // Ao trocar de qualidade, continua de onde estava. Se o servidor já guardou um ponto mais à
  // frente (a rede mudou depois e o vídeo recarregou sozinho), vale o dele.
  const inicio = continuarDe !== undefined ? Math.max(continuarDe, salvo) : salvo;
  const ultimo = useRef({ posicao: inicio, informadoEm: inicio, iniciou: false });

  const episodio = item.Type === 'Episode';
  const titulo = episodio ? item.SeriesName || item.Name : item.Name;
  const subtitulo = episodio ? [jf.rotuloEpisodio(item), item.Name].filter(Boolean).join(' · ') : undefined;

  const fila: ItemFila[] = episodios.map((e) => ({
    id: e.Id,
    titulo: [jf.rotuloEpisodio(e), e.Name].filter(Boolean).join(' · '),
    detalhe: [e.RunTimeTicks ? formatarDuracao(jf.ticksParaSegundos(e.RunTimeTicks)) : '', e.UserData?.Played ? 'Assistido' : '']
      .filter(Boolean)
      .join(' · '),
    imagem: jf.imagemLarga(servidor, e, 240),
    progresso: e.UserData?.Played ? 0 : jf.progressoDe(e),
  }));

  const legendas: FonteLegenda[] = reproducao.legendas.map((l) => ({
    id: `jf-${l.indice}`,
    rotulo: l.forcada ? `${nomeDoIdioma(l.idioma)} (forçada)` : l.idioma ? nomeDoIdioma(l.idioma) : l.rotulo,
    origem: l.rotulo,
    idioma: l.idioma,
    carregar: () => baixarLegenda(l.url),
  }));

  const detalhes = [
    item.ProductionYear ? String(item.ProductionYear) : '',
    item.OfficialRating ?? '',
    item.RunTimeTicks ? formatarDuracao(jf.ticksParaSegundos(item.RunTimeTicks)) : '',
    item.CommunityRating ? `★ ${item.CommunityRating.toFixed(1)}` : '',
  ].filter(Boolean);

  const onCarregou = useCallback(
    (pos: number) => {
      ultimo.current.iniciou = true;
      jf.informarReproducao(servidor, deviceId, 'inicio', reproducao, item.Id, pos);
    },
    [servidor, deviceId, reproducao, item.Id],
  );

  const onPosicao = useCallback(
    (posicao: number, duracaoAgora: number, tocando: boolean) => {
      const u = ultimo.current;
      u.posicao = posicao;
      if (!u.iniciou) return;
      aoAndar(posicao);
      lembrarNaContinuar(servidor, item, proximo, posicao, duracaoAgora || jf.ticksParaSegundos(item.RunTimeTicks));
      if (!tocando || Math.abs(posicao - u.informadoEm) >= INFORMAR_A_CADA_S) {
        u.informadoEm = posicao;
        jf.informarReproducao(servidor, deviceId, 'progresso', reproducao, item.Id, posicao, !tocando);
      }
    },
    [servidor, deviceId, reproducao, item, proximo, aoAndar],
  );

  // Ao sair, o servidor guarda a posição final (e marca como visto se chegou perto do fim).
  useEffect(() => {
    const u = ultimo.current;
    return () => {
      if (u.iniciou) jf.informarReproducao(servidor, deviceId, 'fim', reproducao, item.Id, u.posicao);
    };
  }, [servidor, deviceId, reproducao, item.Id]);

  return (
    <View style={styles.tela}>
      <ReprodutorVideo
        fonte={fonte}
        titulo={titulo}
        subtitulo={subtitulo}
        inicio={inicio}
        duracaoInicial={jf.ticksParaSegundos(item.RunTimeTicks)}
        onPosicao={onPosicao}
        onCarregou={onCarregou}
        mensagemErro={`Não consegui tocar esse vídeo. Confira se o servidor está ligado e se ele permite converter vídeos para este ${APARELHO}.`}
        onGirar={onGirar}
        info={{ titulo: item.Name, subtitulo: episodio ? [item.SeriesName, jf.rotuloEpisodio(item)].filter(Boolean).join(' · ') : undefined, descricao: item.Overview, imagem: jf.poster(servidor, item, 300), detalhes }}
        fila={fila.length > 1 ? { titulo: 'Episódios', itens: fila, atualId: item.Id, onEscolher: (id) => router.setParams({ id }) } : undefined}
        legendas={legendas}
        qualidade={qualidade}
        aoTerminar={
          proximo
            ? {
                rotulo: `Próximo: ${jf.rotuloEpisodio(proximo) || proximo.Name}`,
                onPress: () => router.setParams({ id: proximo.Id }),
              }
            : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#000' },
});
