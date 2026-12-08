import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { SubtitleTrack } from 'expo-video';
import { ComponentProps, memo, ReactNode } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { nomeDoIdioma } from '@telinha/core/sources/legendas';
import { TamanhoLegenda } from '../store/preferenciasPlayer';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { APARELHO } from '../textos';

export type ItemFila = { id: string; titulo: string; detalhe?: string; imagem?: string; progresso?: number };
export type InfoVideo = { titulo: string; subtitulo?: string; descricao?: string; imagem?: string; detalhes?: string[] };

const ALTURA_ITEM = 72;

function Cabecalho({ icone, titulo, extra, onFechar }: { icone: ComponentProps<typeof Ionicons>['name']; titulo: string; extra?: string; onFechar: () => void }) {
  return (
    <View style={styles.cabecalho}>
      <Ionicons name={icone} size={20} color={cores.destaque} />
      <Text style={styles.titulo} numberOfLines={1}>{titulo}</Text>
      {extra ? <Text style={styles.extra}>{extra}</Text> : null}
      <Pressable onPress={onFechar} hitSlop={12} accessibilityLabel="Fechar painel" style={{ marginLeft: 'auto' }}>
        <Ionicons name="close-circle" size={28} color={cores.textoSecundario} />
      </Pressable>
    </View>
  );
}

/** Lista para trocar de vídeo (episódios da série, arquivos da biblioteca). */
export function PainelLista({
  titulo,
  itens,
  atualId,
  onEscolher,
  onFechar,
}: {
  titulo: string;
  itens: ItemFila[];
  atualId: string;
  onEscolher: (id: string) => void;
  onFechar: () => void;
}) {
  useTemaAtual();
  const indice = Math.max(0, itens.findIndex((i) => i.id === atualId));
  return (
    <View style={styles.painel}>
      <Cabecalho icone="list" titulo={titulo} extra={String(itens.length)} onFechar={onFechar} />
      <FlatList
        data={itens}
        keyExtractor={(i) => i.id}
        renderItem={({ item }) => <Linha item={item} atual={item.id === atualId} onPress={onEscolher} />}
        getItemLayout={(_, i) => ({ length: ALTURA_ITEM, offset: ALTURA_ITEM * i, index: i })}
        initialScrollIndex={Math.max(0, indice - 1)}
        initialNumToRender={12}
        windowSize={7}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const Linha = memo(function Linha({ item, atual, onPress }: { item: ItemFila; atual: boolean; onPress: (id: string) => void }) {
  useTemaAtual();
  return (
    <Pressable
      onPress={() => onPress(item.id)}
      style={({ pressed }) => [styles.linha, atual && styles.linhaAtual, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityState={{ selected: atual }}
      accessibilityLabel={`${item.titulo}${atual ? ', tocando agora' : ''}`}
    >
      <View style={styles.miniatura}>
        {item.imagem ? <Image source={{ uri: item.imagem }} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={item.id} /> : null}
        {!item.imagem ? <Ionicons name="film" size={20} color={cores.textoSecundario} /> : null}
        {item.progresso ? (
          <View style={styles.barra}>
            <View style={[styles.barraCheia, { width: `${Math.min(1, item.progresso) * 100}%` }]} />
          </View>
        ) : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.nome, atual && { color: cores.destaque }]} numberOfLines={2}>{item.titulo}</Text>
        {item.detalhe ? <Text style={styles.detalhe} numberOfLines={1}>{item.detalhe}</Text> : null}
      </View>
      {atual ? <Ionicons name="volume-high" size={20} color={cores.destaque} /> : null}
    </Pressable>
  );
});

/** Informações do vídeo (deslizar ↑ ou toque longo). */
export function PainelInfo({ info, onFechar }: { info: InfoVideo; onFechar: () => void }) {
  useTemaAtual();
  return (
    <View style={styles.painel}>
      <Cabecalho icone="information-circle-outline" titulo="Informações" onFechar={onFechar} />
      <ScrollView contentContainerStyle={styles.infoCorpo}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {info.imagem ? <Image source={{ uri: info.imagem }} style={styles.infoCapa} contentFit="cover" /> : null}
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.infoTitulo}>{info.titulo}</Text>
            {info.subtitulo ? <Text style={styles.detalhe}>{info.subtitulo}</Text> : null}
            {info.detalhes?.length ? <Text style={styles.detalhe}>{info.detalhes.join(' · ')}</Text> : null}
          </View>
        </View>
        {info.descricao ? <Text style={styles.descricao}>{info.descricao}</Text> : null}
      </ScrollView>
    </View>
  );
}

export type OpcaoLegenda = {
  id: string;
  rotulo: string;
  detalhe?: string;
  ativa: boolean;
  carregando?: boolean;
};

/** Escolha de legenda, tamanho e atraso. */
export function PainelLegendas({
  externas,
  nativas,
  nativaAtual,
  nenhuma,
  onNenhuma,
  onExterna,
  onNativa,
  onArquivo,
  tamanho,
  onTamanho,
  atraso,
  onAtraso,
  mostrarAjustes,
  onFechar,
}: {
  externas: OpcaoLegenda[];
  nativas: SubtitleTrack[];
  nativaAtual: SubtitleTrack | null;
  nenhuma: boolean;
  onNenhuma: () => void;
  onExterna: (id: string) => void;
  onNativa: (t: SubtitleTrack) => void;
  onArquivo: () => void;
  tamanho: TamanhoLegenda;
  onTamanho: (t: TamanhoLegenda) => void;
  atraso: number;
  onAtraso: (s: number) => void;
  /** Tamanho e atraso só valem para legendas desenhadas pelo app (externas). */
  mostrarAjustes: boolean;
  onFechar: () => void;
}) {
  useTemaAtual();
  return (
    <View style={styles.painel}>
      <Cabecalho icone="text" titulo="Legendas" onFechar={onFechar} />
      <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
        <Opcao rotulo="Desligadas" ativa={nenhuma} onPress={onNenhuma} />
        {nativas.length ? <Secao>No vídeo</Secao> : null}
        {nativas.map((t, i) => (
          <Opcao
            key={`${t.id ?? t.language}-${i}`}
            rotulo={t.label || nomeDoIdioma(t.language)}
            detalhe={t.name && t.name !== t.label ? t.name : undefined}
            ativa={!!nativaAtual && (nativaAtual.id ?? nativaAtual.label) === (t.id ?? t.label) && nativaAtual.language === t.language}
            onPress={() => onNativa(t)}
          />
        ))}
        {externas.length ? <Secao>Disponíveis</Secao> : null}
        {externas.map((o) => (
          <Opcao key={o.id} rotulo={o.rotulo} detalhe={o.detalhe} ativa={o.ativa} carregando={o.carregando} onPress={() => onExterna(o.id)} />
        ))}
        <Pressable onPress={onArquivo} style={({ pressed }) => [styles.opcao, pressed && { opacity: 0.6 }]} accessibilityRole="button">
          <Ionicons name="folder-open-outline" size={20} color={cores.destaque} />
          <Text style={[styles.nome, { color: cores.destaque }]}>Abrir arquivo do {APARELHO} (.srt, .vtt)</Text>
        </Pressable>

        {mostrarAjustes ? (
          <>
            <Secao>Tamanho</Secao>
            <View style={styles.ajustes}>
              {(['P', 'M', 'G'] as const).map((t) => (
                <Pressable
                  key={t}
                  onPress={() => onTamanho(t)}
                  style={[styles.chip, tamanho === t && styles.chipAtivo]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: tamanho === t }}
                  accessibilityLabel={{ P: 'Pequena', M: 'Média', G: 'Grande' }[t]}
                >
                  <Text style={[styles.chipTexto, tamanho === t && { color: '#fff' }]}>{{ P: 'Pequena', M: 'Média', G: 'Grande' }[t]}</Text>
                </Pressable>
              ))}
            </View>
            <Secao>Sincronia</Secao>
            <View style={styles.ajustes}>
              <Pressable onPress={() => onAtraso(atraso - 0.5)} style={styles.chip} accessibilityLabel="Legenda meio segundo antes">
                <Text style={styles.chipTexto}>−0,5 s</Text>
              </Pressable>
              <Text style={[styles.nome, { minWidth: 92, textAlign: 'center' }]}>
                {atraso === 0 ? 'Sem ajuste' : `${atraso > 0 ? '+' : ''}${atraso.toFixed(1).replace('.', ',')} s`}
              </Text>
              <Pressable onPress={() => onAtraso(atraso + 0.5)} style={styles.chip} accessibilityLabel="Legenda meio segundo depois">
                <Text style={styles.chipTexto}>+0,5 s</Text>
              </Pressable>
              {atraso !== 0 ? (
                <Pressable onPress={() => onAtraso(0)} hitSlop={8}>
                  <Text style={[styles.chipTexto, { color: cores.destaque }]}>Zerar</Text>
                </Pressable>
              ) : null}
            </View>
            <Text style={[styles.detalhe, { paddingHorizontal: 16 }]}>
              Se a fala aparece antes da voz, use +; se aparece depois, use −.
            </Text>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Secao({ children }: { children: ReactNode }) {
  return <Text style={styles.secao}>{children}</Text>;
}

function Opcao({ rotulo, detalhe, ativa, carregando, onPress }: { rotulo: string; detalhe?: string; ativa: boolean; carregando?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.opcao, ativa && styles.linhaAtual, pressed && { opacity: 0.6 }]}
      accessibilityRole="radio"
      accessibilityState={{ checked: ativa, busy: carregando }}
      accessibilityLabel={[rotulo, detalhe].filter(Boolean).join(', ')}
    >
      {carregando ? (
        <ActivityIndicator size="small" color={cores.destaque} />
      ) : (
        <Ionicons name={ativa ? 'radio-button-on' : 'radio-button-off'} size={20} color={ativa ? cores.destaque : cores.textoSecundario} />
      )}
      <View style={{ flex: 1 }}>
        <Text style={[styles.nome, ativa && { color: cores.destaque }]} numberOfLines={1}>{rotulo}</Text>
        {detalhe ? <Text style={styles.detalhe} numberOfLines={1}>{detalhe}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = criarEstilos((cores) => ({
  painel: { flex: 1, backgroundColor: cores.superficie },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: cores.borda,
  },
  titulo: { color: cores.texto, fontSize: 17, fontWeight: '700', flexShrink: 1 },
  extra: { color: cores.textoSecundario, fontSize: 13 },
  linha: { height: ALTURA_ITEM, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  linhaAtual: { backgroundColor: cores.fundo },
  miniatura: {
    width: 88,
    aspectRatio: 16 / 9,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: cores.fundo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barra: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(255,255,255,0.25)' },
  barraCheia: { height: 3, backgroundColor: cores.erro },
  nome: { color: cores.texto, fontSize: 14, fontWeight: '600' },
  detalhe: { color: cores.textoSecundario, fontSize: 12, marginTop: 2 },
  infoCorpo: { padding: 16, gap: 14 },
  infoCapa: { width: 84, aspectRatio: 2 / 3, borderRadius: 8, backgroundColor: cores.fundo },
  infoTitulo: { color: cores.texto, fontSize: 18, fontWeight: '700' },
  descricao: { color: cores.texto, fontSize: 14, lineHeight: 20 },
  secao: { color: cores.textoSecundario, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 6 },
  opcao: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  ajustes: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: cores.fundo,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  chipAtivo: { backgroundColor: cores.destaque, borderColor: cores.destaque },
  chipTexto: { color: cores.texto, fontSize: 14, fontWeight: '500' },
}));
