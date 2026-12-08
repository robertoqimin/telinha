import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { EmptyState } from '../../components/EmptyState';
import { FonteLegenda, ItemFila, ReprodutorVideo } from '../../components/ReprodutorVideo';
import { useCarregar } from '../../hooks/useCarregar';
import { useRotacaoDoPlayer } from '../../hooks/useRotacaoDoPlayer';
import { baixarLegenda, nomeDoIdioma } from '@telinha/core/sources/legendas';
import * as st from '@telinha/core/sources/stremio';
import { useContinuar } from '../../store/continuar';
import { useFontes } from '../../store/fontes';
import { useProgressoStremio } from '../../store/progressoStremio';
import { EpisodioFila, montarParaTocar, ParaTocar, useReproducaoStremio } from '../../store/reproducaoStremio';
import { escuro, useTemaAtual } from '../../theme';
import { APARELHO } from '../../textos';
import { avisar } from '../../components/Dialogo';

/**
 * "Continuar assistindo" (Início e Biblioteca): guarda a série com o episódio atual.
 * No fim do episódio, passa para o próximo; no fim da série ou do filme, sai da lista.
 */
function lembrarNaContinuar(atual: ParaTocar, proximo: EpisodioFila | undefined, posicao: number, duracao: number) {
  const { progresso } = atual;
  const filme = progresso.tipo === 'movie' || !atual.episodios?.length;
  const base = {
    fonte: 'stremio' as const,
    fonteId: progresso.addonId,
    metaId: progresso.metaId,
    tipo: filme ? ('filme' as const) : ('serie' as const),
    nome: progresso.nome,
    poster: progresso.imagem,
    fundo: atual.fundo,
    link: atual.link,
  };
  const perto = duracao > 0 && posicao > duracao - 30;
  if (perto && !filme) {
    if (proximo) useContinuar.getState().registrar({ ...base, videoId: proximo.videoId, rotulo: proximo.rotulo, tituloVideo: proximo.titulo, posicao: 0, duracao: 0 });
    else useContinuar.getState().remover(`${progresso.addonId}|${progresso.metaId}`);
    return;
  }
  if (posicao < 5) return;
  const ep = atual.episodios?.find((e) => e.videoId === progresso.videoId);
  useContinuar.getState().registrar({ ...base, videoId: progresso.videoId, rotulo: ep?.rotulo, tituloVideo: ep?.titulo, posicao, duracao });
}

/** Toca um link escolhido na lista de links de um add-on. */
export default function AssistirStremio() {
  const tema = useTemaAtual();
  const atual = useReproducaoStremio((s) => s.atual);
  // Fica aqui (e não no player) para a tela cheia continuar ao trocar de episódio.
  const { width, height } = useWindowDimensions();
  const girar = useRotacaoDoPlayer(width > height);
  const [trocando, setTrocando] = useState(false);

  /** Outro episódio: tenta o link equivalente; sem ele, abre a lista de links desse episódio. */
  const trocarPara = useCallback(
    async (videoId: string) => {
      if (!atual || trocando) return;
      const ep = atual.episodios?.find((e) => e.videoId === videoId);
      if (!ep) return;
      const { progresso } = atual;
      const contexto = { ...progresso, videoId, rotulo: ep.rotulo };
      setTrocando(true);
      try {
        const addons = useFontes.getState().addons;
        const [links, meta] = await Promise.all([
          st.streams(addons, progresso.tipo, videoId),
          st.meta(addons, progresso.tipo, progresso.metaId, progresso.addonId),
        ]);
        const igual = st.linkEquivalente(links, atual.link);
        if (igual) {
          useReproducaoStremio.getState().definir(montarParaTocar(igual, contexto, meta));
          return;
        }
        router.replace({
          pathname: '/stremio/links',
          params: { addon: progresso.addonId, tipo: progresso.tipo, videoId, metaId: progresso.metaId, nome: progresso.nome, rotulo: ep.rotulo ?? '', imagem: progresso.imagem ?? '' },
        });
      } catch {
        avisar('Não consegui abrir o episódio', 'Tente de novo.');
      } finally {
        setTrocando(false);
      }
    },
    [atual, trocando],
  );

  if (!atual) {
    return (
      <View style={[styles.tela, { backgroundColor: tema.fundo }]}>
        <EmptyState icone="alert-circle-outline" titulo="Nada para tocar" acao={{ rotulo: 'Voltar', onPress: () => router.back() }} />
      </View>
    );
  }

  return (
    <View style={styles.tela}>
      <Sessao key={`${atual.progresso.videoId}|${atual.uri}`} atual={atual} onGirar={girar} onTrocar={trocarPara} />
      {trocando ? (
        <View style={styles.trocando} pointerEvents="none">
          <ActivityIndicator color="#fff" />
          <Text style={styles.trocandoTexto}>Procurando o link do episódio…</Text>
        </View>
      ) : null}
    </View>
  );
}

function Sessao({ atual, onGirar, onTrocar }: { atual: ParaTocar; onGirar: () => void; onTrocar: (videoId: string) => void }) {
  const { progresso } = atual;
  const [inicio] = useState(() => useProgressoStremio.getState().itens[progresso.videoId]?.posicao ?? 0);
  const [fonte] = useState(() => ({ uri: atual.uri, headers: atual.headers, metadata: { title: atual.titulo, artwork: progresso.imagem } }));
  const salvos = useProgressoStremio((s) => s.itens);

  // Legendas: as que vieram com o link e as dos add-ons de legenda.
  const { dados: dosAddons } = useCarregar(
    () => st.legendas(useFontes.getState().addons, progresso.tipo, progresso.videoId),
    [progresso.tipo, progresso.videoId],
  );
  const legendas = useMemo<FonteLegenda[]>(() => {
    const todas = [...(atual.legendas ?? []).map((l) => ({ ...l, addonNome: 'Link' })), ...(dosAddons ?? [])];
    const vistas = new Set<string>();
    return todas
      .filter((l) => (vistas.has(l.url) ? false : (vistas.add(l.url), true)))
      .map((l, i) => ({
        id: `st-${i}-${l.id ?? l.url}`,
        rotulo: nomeDoIdioma(l.lang),
        idioma: l.lang,
        origem: l.addonNome,
        carregar: () => baixarLegenda(l.url, atual.headers),
      }));
  }, [atual.legendas, atual.headers, dosAddons]);

  const episodios = atual.episodios;
  const indice = episodios?.findIndex((e) => e.videoId === progresso.videoId) ?? -1;
  const proximo = episodios && indice >= 0 ? episodios[indice + 1] : undefined;
  const fila: ItemFila[] | undefined = episodios?.map((e) => {
    const p = salvos[e.videoId];
    return {
      id: e.videoId,
      titulo: [e.rotulo, e.titulo].filter(Boolean).join(' · '),
      imagem: e.imagem,
      progresso: p?.duracao ? p.posicao / p.duracao : 0,
    };
  });

  return (
    <ReprodutorVideo
      fonte={fonte}
      titulo={atual.titulo}
      subtitulo={atual.subtitulo}
      inicio={inicio}
      onPosicao={(posicao, duracao) => {
        // Ao sair, a duração vem 0: mantém a última conhecida.
        const anterior = useProgressoStremio.getState().itens[progresso.videoId];
        const total = duracao || anterior?.duracao || 0;
        useProgressoStremio.getState().salvar({ ...progresso, posicao, duracao: total });
        lembrarNaContinuar(atual, proximo, posicao, total);
      }}
      mensagemErro={`Não consegui tocar esse link. Ele pode estar fora do ar ou num formato que este ${APARELHO} não toca. Tente outro link.`}
      onGirar={onGirar}
      info={atual.info}
      fila={fila && fila.length > 1 ? { titulo: 'Episódios', itens: fila, atualId: progresso.videoId, onEscolher: onTrocar } : undefined}
      legendas={legendas}
      aoTerminar={proximo ? { rotulo: `Próximo: ${proximo.rotulo || proximo.titulo}`, onPress: () => onTrocar(proximo.videoId) } : undefined}
    />
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#000' },
  trocando: {
    position: 'absolute',
    top: '45%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(0,0,0,0.75)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  trocandoTexto: { color: escuro.texto },
});
