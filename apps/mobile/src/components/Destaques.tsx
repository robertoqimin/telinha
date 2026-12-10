import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as jf from '@telinha/core/sources/jellyfin';
import * as st from '@telinha/core/sources/stremio';
import { Channel } from '@telinha/core/types';
import { useCanaisVisiveis } from '../hooks/useCanais';
import { useCarregar } from '../hooks/useCarregar';
import { abrirCanal, abrirItemJellyfin, abrirMetaStremio } from '../navegacao';
import { useAgoraPassando, useEpg } from '../store/epg';
import { useFavoritos } from '../store/favoritos';
import { useFontes } from '../store/fontes';
import { useHistorico } from '../store/historico';
import { temBarraSuperior, temMouse } from '../tamanhos';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import type { FaixaDeFonte } from './FaixasFontes';

/** Um título recomendado no banner do topo (série, filme ou canal de TV). */
export type Destaque = {
  chave: string;
  titulo: string;
  logo?: string;
  /** Imagem larga; canais não têm, e o banner mostra o logo. */
  fundo?: string;
  sinopse?: string;
  nota?: { fonte: 'imdb' | 'estrela'; valor: string };
  dados: string[];
  generos?: string[];
  serie: boolean;
  /** Nome do add-on, servidor ou "TV ao vivo". */
  origem: string;
  abrir: () => void;
  canal?: Channel;
};

const MAXIMO = 10;
/** Títulos de cada fonte (add-on, servidor ou canais). */
const POR_FONTE = 3;
const CANAIS = 3;
const TROCA_MS = 8000;

// Sorteio novo a cada vez que o app abre; dentro da mesma abertura, fica igual entre um desenho e outro.
const SEMENTE = Math.random().toString(36).slice(2);

function numeroDe(texto: string) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Ordem aleatória, mas a mesma para a mesma abertura do app e rodada (puxar para atualizar sorteia de novo). */
function embaralhar<T>(itens: T[], chave: (t: T) => string, rodada: number): T[] {
  const peso = new Map(itens.map((t) => [t, numeroDe(`${SEMENTE}|${rodada}|${chave(t)}`)]));
  return [...itens].sort((a, b) => peso.get(a)! - peso.get(b)!);
}

// Quando o add-on não manda imagem larga, a do Metahub (o mesmo que o Stremio usa) serve para ids do IMDb.
const METAHUB = 'https://images.metahub.space';

function deStremio(addon: st.AddonStremio, m: st.MetaPrevia): Destaque | null {
  const imdb = /^tt\d+$/.test(m.id) ? m.id : undefined;
  const fundo = m.background || (imdb && `${METAHUB}/background/medium/${imdb}/img`);
  if (!fundo) return null;
  return {
    chave: `${addon.id}|${m.id}`,
    titulo: m.name,
    logo: m.logo || (imdb && `${METAHUB}/logo/medium/${imdb}/img`) || undefined,
    fundo,
    sinopse: m.description,
    nota: m.imdbRating ? { fonte: 'imdb', valor: String(m.imdbRating) } : undefined,
    dados: [m.releaseInfo ? String(m.releaseInfo) : '', m.runtime ?? ''].filter(Boolean),
    generos: m.genres,
    serie: m.type === 'series',
    origem: st.nomeDoAddon(addon),
    abrir: () => abrirMetaStremio(addon.id, m),
  };
}

function deJellyfin(s: jf.ServidorJellyfin, i: jf.ItemJellyfin): Destaque | null {
  const fundo = jf.fundo(s, i, 1600);
  if (!fundo) return null;
  return {
    chave: `${s.id}|${i.Id}`,
    titulo: i.Name,
    logo: jf.logo(s, i),
    fundo,
    sinopse: i.Overview,
    nota: i.CommunityRating ? { fonte: 'estrela', valor: i.CommunityRating.toFixed(1) } : undefined,
    dados: [i.ProductionYear ? String(i.ProductionYear) : '', i.OfficialRating ?? ''].filter(Boolean),
    generos: i.Genres,
    serie: i.Type === 'Series',
    origem: s.nome,
    abrir: () => abrirItemJellyfin(s.id, i),
  };
}

/**
 * Canais para o banner da Início: alguns dos favoritos e dos vistos há pouco, e o resto sorteado
 * entre os que estão no ar e têm logo.
 */
export function useDestaquesDeCanais(rodada: number): Destaque[] {
  const canais = useCanaisVisiveis(null);
  const favoritos = useFavoritos((s) => s.ids);
  const historico = useHistorico((s) => s.itens);
  return useMemo(() => {
    const comLogo = canais.filter((c) => c.logo);
    const preferidos = new Set([...favoritos, ...historico.filter((h) => h.tipo === 'canal').map((h) => h.refId)]);
    const conhecidos = embaralhar(comLogo.filter((c) => preferidos.has(c.id)), (c) => c.id, rodada).slice(0, 2);
    const outros = embaralhar(comLogo.filter((c) => !preferidos.has(c.id)), (c) => c.id, rodada);
    const escolhidos = [...conhecidos, ...outros].slice(0, CANAIS);
    return escolhidos.map(
      (c): Destaque => ({
        chave: `canal|${c.id}`,
        titulo: c.nome,
        logo: c.logo,
        dados: [],
        generos: c.categorias,
        serie: false,
        origem: 'TV ao vivo',
        abrir: () => abrirCanal(c, escolhidos),
        canal: c,
      }),
    );
  }, [canais, favoritos, historico, rodada]);
}

/**
 * Recomendações para o banner: algumas faixas sorteadas de cada fonte, alguns títulos sorteados
 * de cada uma (só os com imagem larga), intercalando as fontes. Os canais entram como mais uma fonte.
 */
export function useDestaques(
  faixas: FaixaDeFonte[],
  rodada: number,
  { faixasPorFonte = 3, canais = [] }: { faixasPorFonte?: number; canais?: Destaque[] } = {},
): Destaque[] {
  const deviceId = useFontes((s) => s.deviceId);
  // As faixas chegam como um array novo a cada desenho; a chave diz quando mudaram de fato.
  const chave = faixas.map((f) => f.chave).join(',');
  const escolhidas = useMemo(() => {
    const porFonte = new Map<string, FaixaDeFonte[]>();
    for (const f of faixas) {
      const fonte = f.tipo === 'jellyfin' ? f.servidor.id : f.addon.id;
      porFonte.set(fonte, [...(porFonte.get(fonte) ?? []), f]);
    }
    return [...porFonte.values()].map((g) => embaralhar(g, (f) => f.chave, rodada).slice(0, faixasPorFonte));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, faixasPorFonte, rodada]);

  const { dados } = useCarregar(
    escolhidas.length
      ? () =>
          Promise.all(
            escolhidas.map(async (grupo) => {
              const listas = await Promise.all(
                grupo.map(async (f) => {
                  try {
                    if (f.tipo === 'stremio') return (await st.catalogo(f.addon, f.catalogo)).map((m) => deStremio(f.addon, m));
                    const r = await jf.itensDaBiblioteca(f.servidor, deviceId, f.biblioteca, { recentes: true, limite: 30 });
                    return r.Items.map((i) => deJellyfin(f.servidor, i));
                  } catch {
                    return [];
                  }
                }),
              );
              const porChave = new Map<string, Destaque>();
              for (const d of listas.flat()) if (d && !porChave.has(d.chave)) porChave.set(d.chave, d);
              return embaralhar([...porChave.values()], (d) => d.chave, rodada).slice(0, POR_FONTE);
            }),
          )
      : null,
    [escolhidas, deviceId, rodada],
  );

  return useMemo(() => {
    const grupos = [...(dados ?? []), canais].filter((g) => g.length);
    // A fonte que abre o banner também muda a cada abertura.
    const ordem = embaralhar(grupos, (g) => g[0].chave, rodada);
    const resultado: Destaque[] = [];
    const maior = Math.max(0, ...ordem.map((g) => g.length));
    for (let i = 0; i < maior; i++) for (const g of ordem) if (g[i]) resultado.push(g[i]);
    return resultado.slice(0, MAXIMO);
  }, [dados, canais, rodada]);
}

/** Banner do topo, como nos streamings: um título por vez, trocando sozinho. */
export function Destaques({ itens }: { itens: Destaque[] }) {
  useTemaAtual();
  const { width, height } = useWindowDimensions();
  const largo = temBarraSuperior(width);
  const [indice, setIndice] = useState(0);
  const [parado, setParado] = useState(false);
  const [opacidade] = useState(() => new Animated.Value(1));
  // Imagem que não abriu tira o título do banner.
  const [falharam, setFalharam] = useState<string[]>([]);
  const validos = useMemo(() => itens.filter((d) => !falharam.includes(d.chave)), [itens, falharam]);
  const total = validos.length;
  const atual = total ? validos[indice % total] : undefined;

  // Troca sozinho; para enquanto o mouse está em cima.
  useEffect(() => {
    if (parado || total < 2) return;
    const t = setTimeout(() => setIndice((i) => (i + 1) % total), TROCA_MS);
    return () => clearTimeout(t);
  }, [indice, parado, total]);

  // Entra suave e já baixa a próxima imagem.
  useEffect(() => {
    opacidade.setValue(0);
    Animated.timing(opacidade, { toValue: 1, duration: 450, useNativeDriver: true }).start();
    const proximo = total ? validos[(indice + 1) % total] : undefined;
    const url = proximo?.fundo ?? proximo?.logo;
    if (url) Image.prefetch(url).catch(() => {});
  }, [indice, total, validos, opacidade]);

  if (!atual) return null;
  const ir = (passo: number) => setIndice((i) => (i + passo + total) % total);
  const alturaLarga = Math.max(380, Math.min(600, width / 2.7, height * 0.66));

  return (
    <View
      style={largo ? { height: alturaLarga, marginTop: -12 } : null}
      onPointerEnter={() => setParado(true)}
      onPointerLeave={() => setParado(false)}
    >
      <Animated.View style={[largo ? StyleSheet.absoluteFill : null, { opacity: opacidade }]}>
        <Pressable
          onPress={atual.abrir}
          style={largo ? styles.imagemLarga : styles.imagemCelular}
          accessibilityRole="button"
          accessibilityLabel={`Abrir ${atual.titulo}`}
        >
          {atual.canal ? (
            <ImagemCanal logo={atual.logo} chave={atual.chave} largo={largo} />
          ) : (
            <Image
              source={{ uri: atual.fundo }}
              // Sem isso, a imagem anterior fica sob o título novo até a próxima baixar.
              recyclingKey={atual.chave}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              contentPosition="top"
              transition={200}
              onError={() => setFalharam((f) => [...f, atual.chave])}
            />
          )}
          {largo ? <View style={[StyleSheet.absoluteFill, styles.veuEsquerda]} pointerEvents="none" /> : null}
          <View style={[StyleSheet.absoluteFill, largo ? styles.veuBaixo : styles.veuCelular]} pointerEvents="none" />
        </Pressable>
        {atual.canal ? <ConteudoCanal d={atual} canal={atual.canal} largo={largo} /> : <Conteudo d={atual} largo={largo} />}
      </Animated.View>

      {largo && total > 1 ? (
        <>
          {/* Com mouse, as setas aparecem ao passar por cima; no toque (tablet) ficam sempre. */}
          <Seta lado="esquerda" onPress={() => ir(-1)} visivel={parado || !temMouse} />
          <Seta lado="direita" onPress={() => ir(1)} visivel={parado || !temMouse} />
        </>
      ) : null}
      {total > 1 ? (
        <View style={[styles.pontos, largo && styles.pontosLargo]}>
          {validos.map((d, i) => (
            <Pressable
              key={d.chave}
              onPress={() => setIndice(i)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Destaque ${i + 1} de ${total}: ${d.titulo}`}
              style={[styles.ponto, i === indice % total && styles.pontoAtual]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Canal não tem imagem larga: o logo grande no meio, com ele mesmo desfocado de fundo. */
function ImagemCanal({ logo, chave, largo }: { logo?: string; chave: string; largo: boolean }) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.fundoCanal]}>
      <Image source={{ uri: logo }} recyclingKey={chave} style={[StyleSheet.absoluteFill, { opacity: 0.35 }]} contentFit="cover" blurRadius={60} />
      <Image
        source={{ uri: logo }}
        recyclingKey={chave}
        style={largo ? styles.logoCanalLargo : styles.logoCanal}
        contentFit="contain"
        transition={200}
      />
    </View>
  );
}

function hora(ms: number) {
  return new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function ConteudoCanal({ d, canal, largo }: { d: Destaque; canal: Channel; largo: boolean }) {
  const { atual, proximo } = useAgoraPassando(canal);
  const agora = useEpg((s) => s.minuto) * 60_000;
  const fracao = atual ? Math.min(1, Math.max(0, (agora - atual.inicio) / (atual.fim - atual.inicio))) : 0;
  return (
    <View style={largo ? styles.conteudoLargo : styles.conteudoCelular} pointerEvents="box-none">
      <View style={styles.linha}>
        <View style={styles.aoVivo}>
          <View style={styles.pontoVivo} />
          <Text style={styles.aoVivoTexto}>AO VIVO</Text>
        </View>
        {largo && d.generos?.length ? <Text style={styles.generos} numberOfLines={1}>{d.generos.slice(0, 3).join(' · ')}</Text> : null}
      </View>
      <Text style={[styles.titulo, largo ? styles.tituloLargo : styles.claro]} numberOfLines={2}>{d.titulo}</Text>
      {atual ? (
        <View style={{ gap: 6 }}>
          <Text style={[styles.dado, !largo && styles.claro]} numberOfLines={1}>Agora: {atual.titulo}</Text>
          {largo ? (
            <View style={styles.progresso}>
              <View style={styles.trilho}>
                <View style={[styles.preenchido, { width: `${fracao * 100}%` }]} />
              </View>
              <Text style={styles.generos}>{hora(atual.inicio)} – {hora(atual.fim)}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
      {largo && proximo ? <Text style={styles.generos} numberOfLines={1}>Depois, às {hora(proximo.inicio)}: {proximo.titulo}</Text> : null}
      {largo ? <BotaoBanner onPress={d.abrir} icone="play" texto="Assistir" /> : null}
    </View>
  );
}

function Conteudo({ d, largo }: { d: Destaque; largo: boolean }) {
  const [semLogo, setSemLogo] = useState<string>();
  const mostrarLogo = d.logo && semLogo !== d.logo;
  return (
    <View style={largo ? styles.conteudoLargo : styles.conteudoCelular} pointerEvents="box-none">
      <Text style={[styles.origem, !largo && styles.claro]}>{d.origem}</Text>
      {mostrarLogo ? (
        <Image
          source={{ uri: d.logo }}
          style={[styles.logo, largo && styles.logoLargo]}
          contentFit="contain"
          contentPosition="left"
          onError={() => setSemLogo(d.logo)}
          accessibilityLabel={d.titulo}
        />
      ) : (
        <Text style={[styles.titulo, largo ? styles.tituloLargo : styles.claro]} numberOfLines={2}>{d.titulo}</Text>
      )}
      <View style={styles.linha}>
        {d.nota ? (
          <View style={styles.nota}>
            {d.nota.fonte === 'imdb' ? <Text style={styles.imdb}>IMDb</Text> : <Ionicons name="star" size={14} color={cores.favorito} />}
            <Text style={[styles.dado, !largo && styles.claro]}>{d.nota.valor}</Text>
          </View>
        ) : null}
        {d.dados.map((x) => (
          <Text key={x} style={[styles.dado, !largo && styles.claro]}>{x}</Text>
        ))}
        {largo && d.generos?.length ? <Text style={styles.generos} numberOfLines={1}>{d.generos.slice(0, 3).join(' · ')}</Text> : null}
      </View>
      {largo && d.sinopse ? <Text style={styles.sinopse} numberOfLines={3}>{d.sinopse}</Text> : null}
      {largo ? <BotaoBanner onPress={d.abrir} icone={d.serie ? 'list' : 'play'} texto={d.serie ? 'Ver episódios' : 'Assistir'} /> : null}
    </View>
  );
}

function BotaoBanner({ onPress, icone, texto }: { onPress: () => void; icone: 'list' | 'play'; texto: string }) {
  return (
    <Pressable
      onPress={onPress}
      style={(estado) => [styles.botao, 'hovered' in estado && estado.hovered ? { opacity: 0.9 } : null, estado.pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
    >
      <Ionicons name={icone} size={20} color="#000" />
      <Text style={styles.botaoTexto}>{texto}</Text>
    </Pressable>
  );
}

function Seta({ lado, onPress, visivel }: { lado: 'esquerda' | 'direita'; onPress: () => void; visivel: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      style={(estado) => [
        styles.seta,
        lado === 'esquerda' ? { left: 6 } : { right: 6 },
        { opacity: visivel ? ('hovered' in estado && estado.hovered ? 1 : 0.7) : 0 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={lado === 'esquerda' ? 'Destaque anterior' : 'Próximo destaque'}
    >
      <Ionicons name={lado === 'esquerda' ? 'chevron-back' : 'chevron-forward'} size={30} color="#fff" />
    </Pressable>
  );
}

const styles = criarEstilos((cores) => ({
  imagemLarga: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '72%' },
  imagemCelular: { marginHorizontal: 16, aspectRatio: 16 / 10, borderRadius: 14, overflow: 'hidden', backgroundColor: cores.superficie },
  veuEsquerda: {
    backgroundImage: `linear-gradient(to right, ${cores.fundo} 0%, ${cores.fundo}E6 12%, ${cores.fundo}80 32%, ${cores.fundo}00 60%)`,
  },
  veuBaixo: {
    backgroundImage: `linear-gradient(to bottom, ${cores.fundo}00 50%, ${cores.fundo}99 78%, ${cores.fundo} 100%)`,
  },
  veuCelular: { backgroundImage: 'linear-gradient(to bottom, rgba(0,0,0,0) 35%, rgba(0,0,0,0.55) 65%, rgba(0,0,0,0.88) 100%)' },
  fundoCanal: { backgroundColor: '#0d0f14', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  logoCanalLargo: { width: '38%', height: '46%', marginLeft: '12%' },
  logoCanal: { width: '46%', height: '46%', marginBottom: '12%' },
  claro: { color: '#fff' },
  conteudoLargo: { position: 'absolute', left: 60, bottom: 56, width: '46%', maxWidth: 620, gap: 12 },
  conteudoCelular: { position: 'absolute', left: 32, right: 32, bottom: 14, gap: 6 },
  origem: { color: cores.textoSecundario, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  logo: { width: '80%', maxWidth: 260, height: 64 },
  logoLargo: { width: '100%', maxWidth: 440, height: 130 },
  titulo: { color: cores.texto, fontSize: 24, fontWeight: '800' },
  tituloLargo: { fontSize: 44, lineHeight: 50 },
  linha: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 },
  nota: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  imdb: { backgroundColor: '#F5C518', color: '#000', fontSize: 11, fontWeight: '900', paddingHorizontal: 4, borderRadius: 3 },
  dado: { color: cores.texto, fontSize: 14, fontWeight: '700' },
  generos: { color: cores.textoSecundario, fontSize: 14, flexShrink: 1 },
  sinopse: { color: cores.texto, fontSize: 16, lineHeight: 24 },
  aoVivo: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#E50914', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  pontoVivo: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#fff' },
  aoVivoTexto: { color: '#fff', fontSize: 11, fontWeight: '900', letterSpacing: 0.6 },
  progresso: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  trilho: { width: 220, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' },
  preenchido: { height: '100%', backgroundColor: cores.destaque },
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    backgroundColor: '#fff',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 4,
  },
  botaoTexto: { color: '#000', fontSize: 16, fontWeight: '800' },
  seta: {
    position: 'absolute',
    top: '50%',
    marginTop: -26,
    width: 38,
    height: 52,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  pontos: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 10 },
  pontosLargo: { position: 'absolute', left: 0, right: 0, bottom: 18, marginTop: 0 },
  ponto: { width: 6, height: 6, borderRadius: 3, backgroundColor: cores.textoSecundario, opacity: 0.6 },
  pontoAtual: { width: 18, backgroundColor: cores.texto, opacity: 1 },
}));
