import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { useEffect, useMemo, useState } from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import * as jf from "@telinha/core/sources/jellyfin";
import * as st from "@telinha/core/sources/stremio";
import { useCarregar } from "../hooks/useCarregar";
import { abrirItemJellyfin, abrirMetaStremio } from "../navegacao";
import { useFontes } from "../store/fontes";
import { temBarraSuperior } from "../tamanhos";
import { cores, criarEstilos, useTemaAtual } from "../theme";
import type { FaixaDeFonte } from "./FaixasFontes";

/** Um título recomendado no banner do topo. */
export type Destaque = {
  chave: string;
  titulo: string;
  logo?: string;
  fundo: string;
  sinopse?: string;
  nota?: { fonte: "imdb" | "estrela"; valor: string };
  dados: string[];
  generos?: string[];
  serie: boolean;
  /** Nome do add-on ou servidor de onde veio. */
  origem: string;
  abrir: () => void;
};

const MAXIMO = 8;
const POR_FONTE = 4;
const TROCA_MS = 8000;

function deStremio(addon: st.AddonStremio, m: st.MetaPrevia): Destaque | null {
  if (!m.background) return null;
  return {
    chave: `${addon.id}|${m.id}`,
    titulo: m.name,
    logo: m.logo,
    fundo: m.background,
    sinopse: m.description,
    nota: m.imdbRating
      ? { fonte: "imdb", valor: String(m.imdbRating) }
      : undefined,
    dados: [m.releaseInfo ? String(m.releaseInfo) : "", m.runtime ?? ""].filter(
      Boolean,
    ),
    generos: m.genres,
    serie: m.type === "series",
    origem: st.nomeDoAddon(addon),
    abrir: () => abrirMetaStremio(addon.id, m),
  };
}

function deJellyfin(
  s: jf.ServidorJellyfin,
  i: jf.ItemJellyfin,
): Destaque | null {
  const fundo = jf.fundo(s, i, 1600);
  if (!fundo) return null;
  return {
    chave: `${s.id}|${i.Id}`,
    titulo: i.Name,
    logo: jf.logo(s, i),
    fundo,
    sinopse: i.Overview,
    nota: i.CommunityRating
      ? { fonte: "estrela", valor: i.CommunityRating.toFixed(1) }
      : undefined,
    dados: [
      i.ProductionYear ? String(i.ProductionYear) : "",
      i.OfficialRating ?? "",
    ].filter(Boolean),
    generos: i.Genres,
    serie: i.Type === "Series",
    origem: s.nome,
    abrir: () => abrirItemJellyfin(s.id, i),
  };
}

/**
 * Recomendações para o banner: os primeiros títulos (com imagem larga) das primeiras faixas
 * de cada fonte, intercalando as fontes.
 */
export function useDestaques(
  faixas: FaixaDeFonte[],
  rodada: number,
  faixasPorFonte = 1,
): Destaque[] {
  const deviceId = useFontes((s) => s.deviceId);
  // As faixas chegam como um array novo a cada desenho; a chave diz quando mudaram de fato.
  const chave = faixas.map((f) => f.chave).join(",");
  const escolhidas = useMemo(() => {
    const porFonte = new Map<string, FaixaDeFonte[]>();
    for (const f of faixas) {
      const fonte = f.tipo === "jellyfin" ? f.servidor.id : f.addon.id;
      const lista = porFonte.get(fonte) ?? [];
      if (lista.length < faixasPorFonte) lista.push(f);
      porFonte.set(fonte, lista);
    }
    return [...porFonte.values()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, faixasPorFonte]);

  const { dados } = useCarregar(
    escolhidas.length
      ? () =>
          Promise.all(
            escolhidas.map(async (grupo) => {
              const listas = await Promise.all(
                grupo.map(async (f) => {
                  try {
                    if (f.tipo === "stremio")
                      return (await st.catalogo(f.addon, f.catalogo)).map((m) =>
                        deStremio(f.addon, m),
                      );
                    const r = await jf.itensDaBiblioteca(
                      f.servidor,
                      deviceId,
                      f.biblioteca,
                      { recentes: true, limite: 12 },
                    );
                    return r.Items.map((i) => deJellyfin(f.servidor, i));
                  } catch {
                    return [];
                  }
                }),
              );
              const vistos = new Set<string>();
              return listas
                .flat()
                .filter(
                  (d): d is Destaque =>
                    !!d && !vistos.has(d.chave) && !!vistos.add(d.chave),
                )
                .slice(0, POR_FONTE);
            }),
          )
      : null,
    [escolhidas, deviceId, rodada],
  );

  return useMemo(() => {
    const grupos = dados ?? [];
    const resultado: Destaque[] = [];
    for (let i = 0; i < POR_FONTE; i++)
      for (const g of grupos) if (g[i]) resultado.push(g[i]);
    return resultado.slice(0, MAXIMO);
  }, [dados]);
}

/** Banner do topo, como nos streamings: um título por vez, trocando sozinho. */
export function Destaques({ itens }: { itens: Destaque[] }) {
  useTemaAtual();
  const { width, height } = useWindowDimensions();
  const largo = temBarraSuperior(width);
  const [indice, setIndice] = useState(0);
  const [parado, setParado] = useState(false);
  const [opacidade] = useState(() => new Animated.Value(1));
  const atual = itens.length ? itens[indice % itens.length] : undefined;
  const total = itens.length;

  // Troca sozinho; para enquanto o mouse está em cima.
  useEffect(() => {
    if (parado || total < 2) return;
    const t = setTimeout(() => setIndice((i) => (i + 1) % total), TROCA_MS);
    return () => clearTimeout(t);
  }, [indice, parado, total]);

  // Entra suave e já baixa a próxima imagem.
  useEffect(() => {
    opacidade.setValue(0);
    Animated.timing(opacidade, {
      toValue: 1,
      duration: 450,
      useNativeDriver: true,
    }).start();
    const proximo = total ? itens[(indice + 1) % total] : undefined;
    if (proximo) Image.prefetch(proximo.fundo).catch(() => {});
  }, [indice, total, itens, opacidade]);

  if (!atual) return null;
  const ir = (passo: number) => setIndice((i) => (i + passo + total) % total);
  const alturaLarga = Math.max(380, Math.min(600, width / 2.7, height * 0.66));

  return (
    <View
      style={largo ? { height: alturaLarga, marginTop: -12 } : null}
      onPointerEnter={() => setParado(true)}
      onPointerLeave={() => setParado(false)}
    >
      <Animated.View
        style={[largo ? StyleSheet.absoluteFill : null, { opacity: opacidade }]}
      >
        <Pressable
          onPress={atual.abrir}
          style={largo ? styles.imagemLarga : styles.imagemCelular}
          accessibilityRole="button"
          accessibilityLabel={`Abrir ${atual.titulo}`}
        >
          <Image
            source={{ uri: atual.fundo }}
            // Sem isso, a imagem anterior fica sob o título novo até a próxima baixar.
            recyclingKey={atual.chave}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition="top"
            transition={200}
          />
          {largo ? (
            <View
              style={[StyleSheet.absoluteFill, styles.veuEsquerda]}
              pointerEvents="none"
            />
          ) : null}
          <View
            style={[
              StyleSheet.absoluteFill,
              largo ? styles.veuBaixo : styles.veuCelular,
            ]}
            pointerEvents="none"
          />
        </Pressable>
        <Conteudo d={atual} largo={largo} />
      </Animated.View>

      {largo && total > 1 ? (
        <>
          <Seta lado="esquerda" onPress={() => ir(-1)} visivel={parado} />
          <Seta lado="direita" onPress={() => ir(1)} visivel={parado} />
        </>
      ) : null}
      {total > 1 ? (
        <View style={[styles.pontos, largo && styles.pontosLargo]}>
          {itens.map((d, i) => (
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

function Conteudo({ d, largo }: { d: Destaque; largo: boolean }) {
  const [semLogo, setSemLogo] = useState<string>();
  const mostrarLogo = d.logo && semLogo !== d.logo;
  return (
    <View
      style={largo ? styles.conteudoLargo : styles.conteudoCelular}
      pointerEvents="box-none"
    >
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
        <Text
          style={[styles.titulo, largo ? styles.tituloLargo : styles.claro]}
          numberOfLines={2}
        >
          {d.titulo}
        </Text>
      )}
      <View style={styles.linha}>
        {d.nota ? (
          <View style={styles.nota}>
            {d.nota.fonte === "imdb" ? (
              <Text style={styles.imdb}>IMDb</Text>
            ) : (
              <Ionicons name="star" size={14} color={cores.favorito} />
            )}
            <Text style={[styles.dado, !largo && styles.claro]}>
              {d.nota.valor}
            </Text>
          </View>
        ) : null}
        {d.dados.map((x) => (
          <Text key={x} style={[styles.dado, !largo && styles.claro]}>
            {x}
          </Text>
        ))}
        {largo && d.generos?.length ? (
          <Text style={styles.generos} numberOfLines={1}>
            {d.generos.slice(0, 3).join(" · ")}
          </Text>
        ) : null}
      </View>
      {largo && d.sinopse ? (
        <Text style={styles.sinopse} numberOfLines={3}>
          {d.sinopse}
        </Text>
      ) : null}
      {largo ? (
        <Pressable
          onPress={d.abrir}
          style={(estado) => [
            styles.botao,
            "hovered" in estado && estado.hovered ? { opacity: 0.9 } : null,
            estado.pressed && { opacity: 0.7 },
          ]}
          accessibilityRole="button"
        >
          <Ionicons name={d.serie ? "list" : "play"} size={20} color="#000" />
          <Text style={styles.botaoTexto}>
            {d.serie ? "Ver episódios" : "Assistir"}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Seta({
  lado,
  onPress,
  visivel,
}: {
  lado: "esquerda" | "direita";
  onPress: () => void;
  visivel: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={(estado) => [
        styles.seta,
        lado === "esquerda" ? { left: 6 } : { right: 6 },
        {
          opacity: visivel
            ? "hovered" in estado && estado.hovered
              ? 1
              : 0.7
            : 0,
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={
        lado === "esquerda" ? "Destaque anterior" : "Próximo destaque"
      }
    >
      <Ionicons
        name={lado === "esquerda" ? "chevron-back" : "chevron-forward"}
        size={30}
        color="#fff"
      />
    </Pressable>
  );
}

const styles = criarEstilos((cores) => ({
  imagemLarga: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    width: "72%",
  },
  imagemCelular: {
    marginHorizontal: 16,
    aspectRatio: 16 / 10,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: cores.superficie,
  },
  veuEsquerda: {
    backgroundImage: `linear-gradient(to right, ${cores.fundo} 0%, ${cores.fundo}E6 12%, ${cores.fundo}80 32%, ${cores.fundo}00 60%)`,
  },
  veuBaixo: {
    backgroundImage: `linear-gradient(to bottom, ${cores.fundo}00 50%, ${cores.fundo}99 78%, ${cores.fundo} 100%)`,
  },
  veuCelular: {
    backgroundImage:
      "linear-gradient(to bottom, rgba(0,0,0,0) 35%, rgba(0,0,0,0.55) 65%, rgba(0,0,0,0.88) 100%)",
  },
  claro: { color: "#fff" },
  conteudoLargo: {
    position: "absolute",
    left: 60,
    bottom: 56,
    width: "46%",
    maxWidth: 620,
    gap: 12,
  },
  conteudoCelular: {
    position: "absolute",
    left: 32,
    right: 32,
    bottom: 14,
    gap: 6,
  },
  origem: {
    color: cores.textoSecundario,
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  logo: { width: "80%", maxWidth: 260, height: 64 },
  logoLargo: { width: "100%", maxWidth: 440, height: 130 },
  titulo: { color: cores.texto, fontSize: 24, fontWeight: "800" },
  tituloLargo: { fontSize: 44, lineHeight: 50 },
  linha: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
  },
  nota: { flexDirection: "row", alignItems: "center", gap: 5 },
  imdb: {
    backgroundColor: "#F5C518",
    color: "#000",
    fontSize: 11,
    fontWeight: "900",
    paddingHorizontal: 4,
    borderRadius: 3,
  },
  dado: { color: cores.texto, fontSize: 14, fontWeight: "700" },
  generos: { color: cores.textoSecundario, fontSize: 14, flexShrink: 1 },
  sinopse: { color: cores.texto, fontSize: 16, lineHeight: 24 },
  botao: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    backgroundColor: "#fff",
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 4,
  },
  botaoTexto: { color: "#000", fontSize: 16, fontWeight: "800" },
  seta: {
    position: "absolute",
    top: "50%",
    marginTop: -26,
    width: 38,
    height: 52,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  pontos: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    marginTop: 10,
  },
  pontosLargo: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 18,
    marginTop: 0,
  },
  ponto: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: cores.textoSecundario,
    opacity: 0.6,
  },
  pontoAtual: { width: 18, backgroundColor: cores.texto, opacity: 1 },
}));
