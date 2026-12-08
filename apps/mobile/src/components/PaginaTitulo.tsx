// Peças da página de um filme ou série (add-on e Jellyfin), no estilo dos serviços de streaming:
// imagem grande ao fundo, título (ou logo), dados, sinopse e botão grande de assistir; abas; episódios.
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { ReactElement, ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControlProps,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { formatarDuracao } from '../store/biblioteca';
import { temBarraSuperior } from '../tamanhos';
import { cores, criarEstilos, useTemaAtual } from '../theme';

/** Layout largo (computador) e a margem lateral das seções. */
export function useLayoutTitulo() {
  const { width } = useWindowDimensions();
  const largo = temBarraSuperior(width);
  return { largo, margem: largo ? 48 : 16 };
}

/** Rolagem da página, com o cabeçalho (botão de voltar) transparente por cima da imagem. */
export function PaginaTitulo({ children, refreshControl }: { children: ReactNode; refreshControl?: ReactElement<RefreshControlProps> }) {
  useTemaAtual();
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 48 }} style={{ backgroundColor: cores.fundo }} refreshControl={refreshControl}>
      <Stack.Screen
        options={{
          title: '',
          headerTransparent: true,
          headerShadowVisible: false,
          headerTintColor: '#fff',
          headerStyle: { backgroundColor: 'transparent' },
        }}
      />
      {children}
    </ScrollView>
  );
}

export type BotaoPrincipal = { rotulo: string; acao?: () => void; carregando?: boolean; desativado?: boolean } | null;

export type DadosTopo = {
  titulo: string;
  /** Título desenhado; se não carregar, aparece o título em texto. */
  logo?: string;
  /** Imagem de fundo larga; sem ela (ou se não carregar), o pôster desfocado faz as vezes. */
  fundo?: string;
  poster?: string;
  /** Nota: selo do IMDb ou estrela. */
  nota?: { fonte: 'imdb' | 'estrela'; valor: string };
  /** Classificação indicativa (ex.: 14), num selo. */
  classificacao?: string;
  /** Ano, duração, temporadas… */
  dados: string[];
  generos?: string[];
  sinopse?: string;
  botao: BotaoPrincipal;
  /** Onde parou, para a barrinha embaixo do botão. */
  progresso?: { fracao: number; faltamSegundos: number };
};

export function TopoTitulo({ dados: d, largo }: { dados: DadosTopo; largo: boolean }) {
  const { height } = useWindowDimensions();
  const [aberta, setAberta] = useState(false);
  const [semLogo, setSemLogo] = useState(false);
  const [fundoFalhou, setFundoFalhou] = useState(false);
  const fundo = (!fundoFalhou && d.fundo) || undefined;
  const imagem = fundo || d.poster || undefined;
  const soPoster = !fundo && !!d.poster;

  const conteudo = (
    <View style={[styles.conteudo, largo ? styles.conteudoLargo : null]}>
      {d.logo && !semLogo ? (
        <Image
          source={{ uri: d.logo }}
          style={[styles.logo, largo && { height: 120 }]}
          contentFit="contain"
          contentPosition="left"
          onError={() => setSemLogo(true)}
          accessibilityLabel={d.titulo}
        />
      ) : (
        <Text style={[styles.titulo, largo && styles.tituloLargo]} numberOfLines={3}>{d.titulo}</Text>
      )}

      <View style={styles.linhaDados}>
        {d.nota ? (
          <View style={styles.nota}>
            {d.nota.fonte === 'imdb' ? <Text style={styles.imdb}>IMDb</Text> : <Ionicons name="star" size={15} color={cores.favorito} />}
            <Text style={styles.dado}>{d.nota.valor}</Text>
          </View>
        ) : null}
        {d.dados.map((x) => (
          <Text key={x} style={styles.dado}>{x}</Text>
        ))}
        {d.classificacao ? <Text style={styles.classificacao}>{d.classificacao}</Text> : null}
      </View>
      {d.generos?.length ? <Text style={styles.generos} numberOfLines={1}>{d.generos.slice(0, 4).join(' · ')}</Text> : null}

      {d.sinopse ? (
        <Pressable onPress={() => setAberta((v) => !v)} accessibilityHint={aberta ? 'Toque para resumir' : 'Toque para ver tudo'}>
          <Text style={[styles.sinopse, largo && { fontSize: 16, lineHeight: 24 }]} numberOfLines={aberta ? undefined : largo ? 4 : 3}>
            {d.sinopse}
          </Text>
        </Pressable>
      ) : null}

      {d.botao ? <Assistir botao={d.botao} largo={largo} progresso={d.progresso} /> : null}
    </View>
  );

  const fundoImagem = imagem ? (
    <Image
      source={{ uri: imagem }}
      style={[StyleSheet.absoluteFill, soPoster && { opacity: 0.45 }]}
      contentFit="cover"
      contentPosition="top"
      blurRadius={soPoster ? 40 : 0}
      transition={250}
      onError={() => setFundoFalhou(true)}
    />
  ) : null;

  if (largo) {
    // Imagem à direita, sumindo para a esquerda e para baixo; o texto fica por cima, à esquerda.
    return (
      <View style={[styles.topoLargo, { minHeight: Math.max(460, Math.min(680, height * 0.72)) }]}>
        {imagem ? (
          <View style={styles.imagemLarga}>
            {fundoImagem}
            <View style={[StyleSheet.absoluteFill, styles.veuEsquerda]} />
            <View style={[StyleSheet.absoluteFill, styles.veuBaixo]} />
            {soPoster ? <Image source={{ uri: d.poster }} style={styles.posterLargo} contentFit="cover" transition={250} /> : null}
          </View>
        ) : null}
        {conteudo}
      </View>
    );
  }
  return (
    <View>
      <View style={styles.imagemCelular}>
        {fundoImagem}
        <View style={[StyleSheet.absoluteFill, styles.veuBaixo]} />
        {soPoster ? <Image source={{ uri: d.poster }} style={styles.posterCelular} contentFit="cover" transition={250} /> : null}
      </View>
      {conteudo}
    </View>
  );
}

function Assistir({ botao, largo, progresso }: { botao: NonNullable<BotaoPrincipal>; largo: boolean; progresso?: DadosTopo['progresso'] }) {
  return (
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
      {progresso && progresso.faltamSegundos > 0 ? (
        <View style={[styles.progresso, !largo && { alignSelf: 'stretch', width: undefined }]}>
          <View style={styles.trilho}>
            <View style={[styles.trilhoCheio, { width: `${Math.min(1, progresso.fracao) * 100}%` }]} />
          </View>
          <Text style={styles.faltam}>Faltam {formatarDuracao(progresso.faltamSegundos)}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** Abas sublinhadas embaixo do topo (Episódios / Detalhes…). */
export function AbasTitulo<T extends string>({
  abas,
  atual,
  onMudar,
  margem,
}: {
  abas: readonly (readonly [T, string])[];
  atual: T;
  onMudar: (aba: T) => void;
  margem: number;
}) {
  return (
    <View style={[styles.abas, { marginHorizontal: margem }]}>
      {abas.map(([valor, rotulo]) => (
        <Pressable key={valor} onPress={() => onMudar(valor)} accessibilityRole="tab" accessibilityState={{ selected: atual === valor }}>
          {(estado) => (
            <View style={[styles.aba, atual === valor && styles.abaAtiva]}>
              <Text style={[styles.abaTexto, (atual === valor || ('hovered' in estado && estado.hovered)) && { color: cores.texto }]}>{rotulo}</Text>
            </View>
          )}
        </Pressable>
      ))}
    </View>
  );
}

/** Alguns servidores já põem "T1E1 - " no título; tira para não repetir o número que a página mostra. */
export function semRotulo(titulo: string) {
  return titulo.replace(/^\s*(T\d+\s*)?E(p\.?)?\s*\d+\s*[-–·:.]\s*/i, '').trim() || titulo;
}

export function LinhaEpisodio({
  imagem,
  cabecalho,
  titulo,
  dados,
  sinopse,
  fracao,
  visto,
  largo,
  primeiro,
  onPress,
}: {
  imagem?: string;
  /** "T1 E3". */
  cabecalho?: string;
  titulo: string;
  /** Data, duração, "Faltam 12 min"… */
  dados: string[];
  sinopse?: string;
  /** 0 a 1. */
  fracao?: number;
  visto?: boolean;
  largo: boolean;
  primeiro: boolean;
  onPress: () => void;
}) {
  const nome = semRotulo(titulo);
  return (
    <Pressable
      onPress={onPress}
      style={[styles.episodio, !primeiro && styles.episodioDivisa, largo && styles.episodioLargo]}
      accessibilityRole="button"
      accessibilityLabel={[cabecalho, nome, visto ? 'assistido' : ''].filter(Boolean).join(' ')}
    >
      {(estado) => {
        const sobre = 'hovered' in estado && !!estado.hovered;
        return (
          <>
            <View style={[styles.episodioCapa, { width: largo ? 300 : 150 }, sobre && { borderColor: cores.texto }]}>
              {imagem ? <Image source={{ uri: imagem }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : null}
              <View style={[styles.episodioPlay, sobre && { backgroundColor: '#fff' }]}>
                <Ionicons name="play" size={largo ? 22 : 16} color={sobre ? '#000' : '#fff'} />
              </View>
              {visto ? (
                <View style={styles.visto}>
                  <Ionicons name="checkmark" size={12} color="#fff" />
                </View>
              ) : null}
              {fracao ? (
                <View style={styles.barra}>
                  <View style={[styles.barraCheia, { width: `${Math.min(1, fracao) * 100}%` }]} />
                </View>
              ) : null}
            </View>
            <View style={{ flex: 1, gap: 6, justifyContent: largo ? 'center' : 'flex-start' }}>
              <Text style={[styles.episodioNome, largo && { fontSize: 17 }]} numberOfLines={2}>
                {cabecalho ? `${cabecalho} – ` : ''}
                {nome}
              </Text>
              {dados.length ? <Text style={styles.episodioDados}>{dados.join(' · ')}</Text> : null}
              {sinopse && largo ? <Text style={styles.episodioSinopse} numberOfLines={3}>{sinopse}</Text> : null}
            </View>
            {sinopse && !largo ? <Text style={[styles.episodioSinopse, styles.sinopseCelular]} numberOfLines={3}>{sinopse}</Text> : null}
          </>
        );
      }}
    </Pressable>
  );
}

/** Aba "Detalhes": a sinopse inteira e uma tabela de rótulo e valor. */
export function DetalhesTitulo({ sinopse, linhas }: { sinopse?: string; linhas: [string, string | undefined][] }) {
  return (
    <View style={{ gap: 18, maxWidth: 900 }}>
      {sinopse ? <Text style={[styles.sinopse, { fontSize: 15, lineHeight: 23 }]}>{sinopse}</Text> : null}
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

/** Texto de aviso dentro de uma aba (ex.: "Nenhum episódio nesta temporada"). */
export function AvisoTitulo({ texto }: { texto: string }) {
  return <Text style={styles.generos}>{texto}</Text>;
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
  classificacao: {
    color: cores.texto,
    fontSize: 12,
    fontWeight: '800',
    borderWidth: 1,
    borderColor: cores.textoSecundario,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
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
  visto: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: cores.noAr,
    alignItems: 'center',
    justifyContent: 'center',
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
