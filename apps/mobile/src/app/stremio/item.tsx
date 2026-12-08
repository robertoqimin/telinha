import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { create } from 'zustand';
import { Chips } from '../../components/Chips';
import { EmptyState } from '../../components/EmptyState';
import { ListaLinks, usarLink, type Contexto } from '../../components/ListaLinks';
import { useCarregar } from '../../hooks/useCarregar';
import { abrirLinksStremio } from '../../navegacao';
import * as st from '@telinha/core/sources/stremio';
import { formatarDuracao } from '../../store/biblioteca';
import { useFontes } from '../../store/fontes';
import { Progresso, useProgressoStremio } from '../../store/progressoStremio';
import { temBarraSuperior } from '../../tamanhos';
import { cores, criarEstilos, useTemaAtual } from '../../theme';

type Aba = 'principal' | 'detalhes';

/**
 * Página de um filme ou série de add-on, no estilo dos serviços de streaming: imagem grande ao fundo,
 * título (ou logo), dados, sinopse e um botão grande de assistir; embaixo, episódios (ou links) e detalhes.
 */
export default function ItemStremio() {
  useTemaAtual();
  const { addon, tipo, id } = useLocalSearchParams<{ addon: string; tipo: string; id: string }>();
  const addons = useFontes((s) => s.addons);
  const { width } = useWindowDimensions();
  const largo = temBarraSuperior(width);
  const [aba, setAba] = useState<Aba>('principal');
  const { dados: meta, carregando, erro, recarregar } = useCarregar(
    () => st.meta(addons, tipo, id, addon),
    [addons, tipo, id, addon],
  );

  if (carregando && !meta) return <ActivityIndicator style={{ flex: 1 }} size="large" color={cores.destaque} />;
  if (erro) return <EmptyState icone="cloud-offline-outline" titulo="Não consegui abrir" texto={erro} acao={{ rotulo: 'Tentar de novo', onPress: recarregar }} />;

  // Sem add-on de detalhes: ainda dá para procurar links pelo id.
  const m: st.Meta = meta ?? { id, type: tipo, name: 'Sem detalhes' };
  const serie = m.type !== 'movie' && !!m.videos?.length;
  const margem = largo ? 48 : 16;

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 48 }} style={{ backgroundColor: cores.fundo }}>
      <Stack.Screen
        options={{
          title: '',
          headerTransparent: true,
          headerShadowVisible: false,
          headerTintColor: '#fff',
          headerStyle: { backgroundColor: 'transparent' },
        }}
      />
      {serie ? <Destaque meta={m} addonId={addon} largo={largo} /> : <DestaqueFilme meta={m} addonId={addon} largo={largo} existe={!!meta} />}

      <View style={[styles.abas, { marginHorizontal: margem }]}>
        {(
          [
            ['principal', serie ? 'Episódios' : 'Formas de assistir'],
            ['detalhes', 'Detalhes'],
          ] as const
        ).map(([valor, rotulo]) => (
          <Pressable key={valor} onPress={() => setAba(valor)} accessibilityRole="tab" accessibilityState={{ selected: aba === valor }}>
            {(estado) => (
              <View style={[styles.aba, aba === valor && styles.abaAtiva]}>
                <Text style={[styles.abaTexto, (aba === valor || ('hovered' in estado && estado.hovered)) && { color: cores.texto }]}>{rotulo}</Text>
              </View>
            )}
          </Pressable>
        ))}
      </View>

      <View style={{ paddingHorizontal: margem, paddingTop: 20 }}>
        {aba === 'detalhes' ? (
          <Detalhes meta={m} />
        ) : serie ? (
          <Episodios meta={m} addonId={addon} largo={largo} />
        ) : (
          <LinksDoFilme meta={m} addonId={addon} existe={!!meta} />
        )}
      </View>
    </ScrollView>
  );
}

// ---------- Topo ----------

function contextoDoFilme(m: st.Meta, addonId: string): Contexto {
  return { videoId: m.id, metaId: m.id, tipo: m.type, addonId, nome: m.name, imagem: m.poster };
}

/** Links do filme, achados pela aba "Formas de assistir" e usados pelo botão "Assistir" do topo. */
const useLinksDoFilme = create<{ id?: string; links?: st.StreamDoAddon[] }>(() => ({}));

function DestaqueFilme({ meta, addonId, largo, existe }: { meta: st.Meta; addonId: string; largo: boolean; existe: boolean }) {
  const salvo = useProgressoStremio((s) => s.itens[meta.id]);
  const links = useLinksDoFilme((s) => (s.id === meta.id ? s.links : undefined));
  const primeiro = links?.find((s) => st.comoTocar(s) === 'player');
  const continuar = !!salvo?.posicao;

  const botao = !existe
    ? null
    : !links
      ? { rotulo: 'Procurando links…', carregando: true }
      : primeiro
        ? { rotulo: continuar ? 'Continuar' : 'Assistir', acao: () => usarLink(primeiro, contextoDoFilme(meta, addonId), meta) }
        : { rotulo: 'Nenhum link toca aqui', desativado: true };

  return <Topo meta={meta} largo={largo} botao={botao} progresso={salvo} />;
}

/** Episódio por onde continuar: o último visto (se parou no meio) ou o seguinte a ele. */
function proximoEpisodio(videos: st.Video[], progresso: Record<string, Progresso>) {
  const vistos = videos.map((v) => progresso[v.id]).filter(Boolean);
  if (!vistos.length) return { video: videos[0], continuar: false };
  vistos.sort((a, b) => b.atualizadoEm - a.atualizadoEm);
  const i = videos.findIndex((v) => v.id === vistos[0].videoId);
  if (vistos[0].posicao > 0) return { video: videos[i], continuar: true };
  return { video: videos[i + 1] ?? videos[i], continuar: true };
}

function Destaque({ meta, addonId, largo }: { meta: st.Meta; addonId: string; largo: boolean }) {
  const progresso = useProgressoStremio((s) => s.itens);
  // Na ordem das temporadas (especiais, temporada 0, por último).
  const videos = useMemo(() => {
    const ts = st.temporadasDe(meta.videos ?? []);
    return [...ts.filter((t) => t.numero > 0), ...ts.filter((t) => t.numero === 0)].flatMap((t) => t.videos);
  }, [meta.videos]);
  const { video, continuar } = proximoEpisodio(videos, progresso);
  const rotulo = video ? st.rotuloVideo(video) : '';
  const p = video ? progresso[video.id] : undefined;
  const botao = video
    ? {
        rotulo: `${continuar ? 'Continuar' : 'Assistir'}${rotulo ? ` ${rotulo}` : ''}`,
        acao: () => abrirEpisodio(meta, addonId, video),
      }
    : null;
  return <Topo meta={meta} largo={largo} botao={botao} progresso={p?.posicao ? p : undefined} temporadas={st.temporadasDe(meta.videos ?? []).filter((t) => t.numero > 0).length} />;
}

function abrirEpisodio(meta: st.Meta, addonId: string, v: st.Video) {
  abrirLinksStremio({ addon: addonId, tipo: meta.type, videoId: v.id, metaId: meta.id, nome: meta.name, rotulo: st.rotuloVideo(v), imagem: meta.poster });
}

type Botao = { rotulo: string; acao?: () => void; carregando?: boolean; desativado?: boolean } | null;

function Topo({ meta, largo, botao, progresso, temporadas }: { meta: st.Meta; largo: boolean; botao: Botao; progresso?: Progresso; temporadas?: number }) {
  const { height } = useWindowDimensions();
  const [aberta, setAberta] = useState(false);
  const [semLogo, setSemLogo] = useState(!meta.logo);
  // Sem fundo (vazio ou que não carrega), o pôster desfocado faz as vezes dele.
  const [fundoFalhou, setFundoFalhou] = useState(false);
  const fundo = (!fundoFalhou && meta.background) || undefined;
  const imagem = fundo || meta.poster || undefined;
  const soPoster = !fundo && !!meta.poster;
  const dados = [
    meta.releaseInfo ? String(meta.releaseInfo) : '',
    meta.runtime ?? '',
    temporadas ? `${temporadas} ${temporadas === 1 ? 'temporada' : 'temporadas'}` : meta.type === 'movie' ? 'Filme' : 'Série',
  ].filter(Boolean);
  const faltam = progresso && progresso.duracao ? progresso.duracao - progresso.posicao : 0;

  const conteudo = (
    <View style={[styles.conteudo, largo ? styles.conteudoLargo : null]}>
      {!semLogo && meta.logo ? (
        <Image
          source={{ uri: meta.logo }}
          style={[styles.logo, largo && { height: 120 }]}
          contentFit="contain"
          contentPosition="left"
          onError={() => setSemLogo(true)}
          accessibilityLabel={meta.name}
        />
      ) : (
        <Text style={[styles.titulo, largo && styles.tituloLargo]} numberOfLines={3}>{meta.name}</Text>
      )}

      <View style={styles.linhaDados}>
        {meta.imdbRating ? (
          <View style={styles.nota}>
            <Text style={styles.imdb}>IMDb</Text>
            <Text style={styles.dado}>{meta.imdbRating}</Text>
          </View>
        ) : null}
        {dados.map((d) => (
          <Text key={d} style={styles.dado}>{d}</Text>
        ))}
      </View>
      {meta.genres?.length ? <Text style={styles.generos} numberOfLines={1}>{meta.genres.slice(0, 4).join(' · ')}</Text> : null}

      {meta.description ? (
        <Pressable onPress={() => setAberta((v) => !v)} accessibilityHint={aberta ? 'Toque para resumir' : 'Toque para ver tudo'}>
          <Text style={[styles.sinopse, largo && { fontSize: 16, lineHeight: 24 }]} numberOfLines={aberta ? undefined : largo ? 4 : 3}>
            {meta.description}
          </Text>
        </Pressable>
      ) : null}

      {botao ? (
        <View style={{ gap: 8, marginTop: 4 }}>
          <Pressable
            onPress={botao.acao}
            disabled={!botao.acao}
            style={(estado) => [
              styles.assistir,
              !largo && { alignSelf: 'stretch' },
              botao.desativado && { opacity: 0.5 },
              'hovered' in estado && estado.hovered && botao.acao ? { opacity: 0.9 } : null,
              estado.pressed && { opacity: 0.7 },
            ]}
            accessibilityRole="button"
          >
            {botao.carregando ? <ActivityIndicator color="#000" /> : <Ionicons name="play" size={24} color="#000" />}
            <Text style={styles.assistirTexto}>{botao.rotulo}</Text>
          </Pressable>
          {faltam > 0 && progresso ? (
            <View style={[styles.progresso, !largo && { alignSelf: 'stretch', width: undefined }]}>
              <View style={styles.trilho}>
                <View style={[styles.trilhoCheio, { width: `${Math.min(1, progresso.posicao / progresso.duracao) * 100}%` }]} />
              </View>
              <Text style={styles.faltam}>Faltam {formatarDuracao(faltam)}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  if (largo) {
    // Imagem à direita, sumindo para a esquerda e para baixo; o texto fica por cima, à esquerda.
    return (
      <View style={[styles.topoLargo, { minHeight: Math.max(460, Math.min(680, height * 0.72)) }]}>
        {imagem ? (
          <View style={styles.imagemLarga}>
            <Image
              source={{ uri: imagem }}
              style={[StyleSheet.absoluteFill, soPoster && { opacity: 0.45 }]}
              contentFit="cover"
              contentPosition="top"
              blurRadius={soPoster ? 40 : 0}
              transition={250}
              onError={() => setFundoFalhou(true)}
            />
            <View style={[StyleSheet.absoluteFill, styles.veuEsquerda]} />
            <View style={[StyleSheet.absoluteFill, styles.veuBaixo]} />
            {soPoster ? (
              <Image source={{ uri: meta.poster }} style={styles.posterLargo} contentFit="cover" transition={250} />
            ) : null}
          </View>
        ) : null}
        {conteudo}
      </View>
    );
  }
  return (
    <View>
      <View style={styles.imagemCelular}>
        {imagem ? (
          <Image
            source={{ uri: imagem }}
            style={[StyleSheet.absoluteFill, soPoster && { opacity: 0.45 }]}
            contentFit="cover"
            contentPosition="top"
            blurRadius={soPoster ? 40 : 0}
            transition={250}
            onError={() => setFundoFalhou(true)}
          />
        ) : null}
        <View style={[StyleSheet.absoluteFill, styles.veuBaixo]} />
        {soPoster ? <Image source={{ uri: meta.poster }} style={styles.posterCelular} contentFit="cover" transition={250} /> : null}
      </View>
      {conteudo}
    </View>
  );
}

// ---------- Abas ----------

function LinksDoFilme({ meta, addonId, existe }: { meta: st.Meta; addonId: string; existe: boolean }) {
  const aoCarregar = useCallback((links: st.StreamDoAddon[]) => useLinksDoFilme.setState({ id: meta.id, links }), [meta.id]);
  return (
    <View style={{ gap: 12, maxWidth: 900 }}>
      {!existe ? (
        <Text style={styles.generos}>Nenhum add-on instalado tem os detalhes deste item. Os links ainda podem aparecer abaixo.</Text>
      ) : null}
      <ListaLinks tipo={meta.type} videoId={meta.id} meta={meta} contexto={contextoDoFilme(meta, addonId)} aoCarregar={aoCarregar} />
    </View>
  );
}

function Episodios({ meta, addonId, largo }: { meta: st.Meta; addonId: string; largo: boolean }) {
  const temporadas = useMemo(() => st.temporadasDe(meta.videos ?? []), [meta.videos]);
  const progresso = useProgressoStremio((s) => s.itens);
  // Começa na temporada do episódio por onde continuar.
  const inicial = useMemo(() => {
    const { video } = proximoEpisodio(meta.videos ?? [], progresso);
    return video?.season ?? temporadas[0]?.numero ?? 0;
    // Só na abertura: depois, a temporada é a que a pessoa escolher.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta.videos]);
  const [escolhida, setEscolhida] = useState<number | null>(null);
  const numero = escolhida ?? inicial;
  const atual = temporadas.find((t) => t.numero === numero) ?? temporadas[0];

  return (
    <View style={{ gap: 8 }}>
      {temporadas.length > 1 ? (
        <View style={{ marginHorizontal: largo ? -48 : -16, marginBottom: 8 }}>
          <Chips
            itens={temporadas.map((t) => ({ valor: String(t.numero), rotulo: t.nome }))}
            selecionado={String(atual?.numero)}
            onSelecionar={(v) => setEscolhida(Number(v))}
          />
        </View>
      ) : null}
      {atual?.videos.map((v, i) => (
        <Episodio
          key={v.id}
          video={v}
          meta={meta}
          largo={largo}
          progresso={progresso[v.id]}
          primeiro={i === 0}
          onPress={() => abrirEpisodio(meta, addonId, v)}
        />
      ))}
    </View>
  );
}

/** Alguns add-ons já põem "T1E1 - " no título; tira para não repetir o número que a página mostra. */
function semRotulo(titulo: string) {
  return titulo.replace(/^\s*(T\d+\s*)?E(p\.?)?\s*\d+\s*[-–·:.]\s*/i, '').trim() || titulo;
}

function Episodio({
  video: v,
  meta,
  largo,
  progresso: p,
  primeiro,
  onPress,
}: {
  video: st.Video;
  meta: st.Meta;
  largo: boolean;
  progresso?: Progresso;
  primeiro: boolean;
  onPress: () => void;
}) {
  const imagem = v.thumbnail || meta.background || meta.poster;
  const numero = st.numeroVideo(v);
  const titulo = semRotulo(st.tituloVideo(v));
  const sinopse = v.overview || v.description;
  const data = v.released ? new Date(v.released).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const fracao = p?.duracao && p.posicao ? Math.min(1, p.posicao / p.duracao) : 0;
  const cabecalho = [v.season ? `T${v.season}` : '', numero != null ? `E${numero}` : ''].filter(Boolean).join(' ');

  return (
    <Pressable
      onPress={onPress}
      style={[styles.episodio, !primeiro && styles.episodioDivisa, largo && styles.episodioLargo]}
      accessibilityRole="button"
      accessibilityLabel={`${st.rotuloVideo(v)} ${titulo}`}
    >
      {(estado) => {
        const sobre = 'hovered' in estado && !!estado.hovered;
        return (
          <>
            <View style={[styles.episodioCapa, { width: largo ? 300 : 150 }, sobre && { borderColor: cores.texto }]}>
              {imagem ? <Image source={{ uri: imagem }} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={v.id} transition={150} /> : null}
              <View style={[styles.episodioPlay, sobre && { backgroundColor: '#fff' }]}>
                <Ionicons name="play" size={largo ? 22 : 16} color={sobre ? '#000' : '#fff'} />
              </View>
              {fracao ? (
                <View style={styles.barra}>
                  <View style={[styles.barraCheia, { width: `${fracao * 100}%` }]} />
                </View>
              ) : null}
            </View>
            <View style={{ flex: 1, gap: 6, justifyContent: largo ? 'center' : 'flex-start' }}>
              <Text style={[styles.episodioNome, largo && { fontSize: 17 }]} numberOfLines={2}>
                {cabecalho ? `${cabecalho} – ` : ''}
                {titulo}
              </Text>
              {data || (p?.posicao && p.duracao) ? (
                <Text style={styles.episodioDados}>
                  {[data, p?.posicao && p.duracao ? `Faltam ${formatarDuracao(p.duracao - p.posicao)}` : ''].filter(Boolean).join(' · ')}
                </Text>
              ) : null}
              {sinopse && largo ? (
                <Text style={styles.episodioSinopse} numberOfLines={3}>{sinopse}</Text>
              ) : null}
            </View>
            {sinopse && !largo ? (
              <Text style={[styles.episodioSinopse, styles.sinopseCelular]} numberOfLines={3}>{sinopse}</Text>
            ) : null}
          </>
        );
      }}
    </Pressable>
  );
}

function Detalhes({ meta }: { meta: st.Meta }) {
  const linhas: [string, string | undefined][] = [
    ['Gêneros', meta.genres?.join(', ')],
    ['Lançamento', meta.releaseInfo ? String(meta.releaseInfo) : undefined],
    ['Duração', meta.runtime],
    ['Nota no IMDb', meta.imdbRating],
    ['Tipo', meta.type === 'movie' ? 'Filme' : meta.type === 'series' ? 'Série' : meta.type],
  ];
  return (
    <View style={{ gap: 18, maxWidth: 900 }}>
      {meta.description ? <Text style={[styles.sinopse, { fontSize: 15, lineHeight: 23 }]}>{meta.description}</Text> : null}
      <View style={{ gap: 12 }}>
        {linhas
          .filter(([, v]) => v)
          .map(([rotulo, valor]) => (
            <View key={rotulo} style={styles.detalhe}>
              <Text style={styles.detalheRotulo}>{rotulo}</Text>
              <Text style={styles.detalheValor}>{valor}</Text>
            </View>
          ))}
      </View>
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  // Topo
  topoLargo: { justifyContent: 'flex-end' },
  imagemLarga: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '72%' },
  imagemCelular: { width: '100%', aspectRatio: 16 / 10, backgroundColor: cores.superficie },
  veuEsquerda: {
    backgroundImage: `linear-gradient(to right, ${cores.fundo} 0%, ${cores.fundo}E6 12%, ${cores.fundo}80 32%, ${cores.fundo}00 60%)`,
  },
  veuBaixo: {
    backgroundImage: `linear-gradient(to bottom, ${cores.fundo}00 45%, ${cores.fundo}99 75%, ${cores.fundo} 100%)`,
  },
  posterLargo: {
    position: 'absolute',
    right: '12%',
    top: '14%',
    height: '72%',
    aspectRatio: 2 / 3,
    borderRadius: 12,
    boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
  },
  posterCelular: { position: 'absolute', alignSelf: 'center', top: '12%', height: '76%', aspectRatio: 2 / 3, borderRadius: 10 },
  conteudo: { paddingHorizontal: 16, gap: 12, marginTop: -40 },
  conteudoLargo: { paddingHorizontal: 48, paddingTop: 120, paddingBottom: 28, marginTop: 0, width: '46%', minWidth: 420, maxWidth: 680 },
  logo: { width: '100%', maxWidth: 380, height: 90 },
  titulo: { color: cores.texto, fontSize: 28, fontWeight: '800', lineHeight: 34 },
  tituloLargo: { fontSize: 42, lineHeight: 50 },
  linhaDados: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 4 },
  nota: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  imdb: { backgroundColor: '#F5C518', color: '#000', fontSize: 11, fontWeight: '900', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 3 },
  dado: { color: cores.texto, fontSize: 15, fontWeight: '700' },
  generos: { color: cores.textoSecundario, fontSize: 14 },
  sinopse: { color: cores.texto, fontSize: 14, lineHeight: 21 },
  assistir: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    alignSelf: 'flex-start',
    minWidth: 220,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: '#fff',
  },
  assistirTexto: { color: '#000', fontSize: 17, fontWeight: '800' },
  progresso: { flexDirection: 'row', alignItems: 'center', gap: 10, width: 320 },
  trilho: { flex: 1, height: 4, borderRadius: 2, backgroundColor: cores.borda, overflow: 'hidden' },
  trilhoCheio: { height: 4, backgroundColor: cores.destaque },
  faltam: { color: cores.textoSecundario, fontSize: 13, fontWeight: '600' },

  // Abas
  abas: { flexDirection: 'row', gap: 28, marginTop: 28, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: cores.borda },
  aba: { paddingVertical: 12, borderBottomWidth: 3, borderBottomColor: 'transparent', marginBottom: -StyleSheet.hairlineWidth },
  abaAtiva: { borderBottomColor: cores.texto },
  abaTexto: { color: cores.textoSecundario, fontSize: 17, fontWeight: '700' },

  // Episódios
  episodio: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, paddingVertical: 16 },
  episodioLargo: { flexWrap: 'nowrap', gap: 24, paddingVertical: 20 },
  episodioDivisa: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: cores.borda },
  episodioCapa: {
    aspectRatio: 16 / 9,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: cores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  episodioPlay: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.85)',
  },
  episodioNome: { color: cores.texto, fontSize: 15, fontWeight: '700' },
  episodioDados: { color: cores.textoSecundario, fontSize: 13, fontWeight: '600' },
  episodioSinopse: { color: cores.textoSecundario, fontSize: 14, lineHeight: 20 },
  sinopseCelular: { width: '100%' },
  barra: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(255,255,255,0.25)' },
  barraCheia: { height: 4, backgroundColor: cores.destaque },

  // Detalhes
  detalhe: { flexDirection: 'row', gap: 16 },
  detalheRotulo: { color: cores.textoSecundario, fontSize: 14, width: 130 },
  detalheValor: { color: cores.texto, fontSize: 14, flex: 1 },
}));
