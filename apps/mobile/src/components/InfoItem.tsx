import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { ComponentProps } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { FOLHA_CENTRAL, useFolhaCentral } from './folhaCentral';

type Icone = ComponentProps<typeof Ionicons>['name'];

export type AcaoItem = { texto: string; icone: Icone; acao: () => void; destaque?: boolean };

/** O que o painel mostra sobre um filme, série ou episódio da Biblioteca. */
export type DadosItem = {
  titulo: string;
  /** Ex.: nome da série num episódio. */
  sobretitulo?: string;
  imagem?: string;
  /** Imagem deitada (16:9), para o cartão que abre ao passar o mouse no computador. */
  imagemLarga?: string;
  /** Logo (de canal): aparece inteiro, centralizado, em vez de cobrir a área da imagem. */
  imagemContida?: boolean;
  /** Largura / altura da capa (2/3 em pé, 16/9 deitada). */
  proporcao?: number;
  /** Ano, duração, classificação… viram uma linha separada por " · ". */
  detalhes: string[];
  nota?: string;
  generos?: string[];
  descricao?: string;
  /** 0 a 1. */
  progresso?: number;
  legendaProgresso?: string;
  visto?: boolean;
  /** De onde veio (servidor ou add-on). */
  fonte?: string;
  acoes: AcaoItem[];
  /** Abre a página do título (o cartão de passar o mouse deixa o título clicável). */
  abrirPagina?: () => void;
};

const usePainel = create<{ dados?: DadosItem }>(() => ({}));
const fechar = () => usePainel.setState({ dados: undefined });

/** Abre o painel de informações (toque longo num pôster da Biblioteca). */
export function mostrarInfoItem(dados: DadosItem) {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  usePainel.setState({ dados });
}

/** Fica uma vez no layout raiz. */
export function InfoItem() {
  useTemaAtual();
  const dados = usePainel((s) => s.dados);
  return (
    <Modal
      visible={!!dados}
      transparent
      animationType="fade"
      onRequestClose={fechar}
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
    >
      {dados ? <Folha dados={dados} /> : null}
    </Modal>
  );
}

function Folha({ dados }: { dados: DadosItem }) {
  useTemaAtual();
  const margens = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const paisagem = width > height;
  const central = useFolhaCentral();
  const proporcao = dados.proporcao ?? 2 / 3;
  const larguraCapa = proporcao >= 1 ? 150 : 92;

  function executar(a: AcaoItem) {
    fechar();
    setTimeout(a.acao, 150);
  }

  return (
    <View style={[styles.fundo, paisagem && { alignItems: 'center' }, central && FOLHA_CENTRAL.fundo]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={fechar} accessibilityLabel="Fechar" />
      <View
        style={[
          styles.folha,
          { paddingBottom: 16 + margens.bottom, maxHeight: height * (paisagem ? 0.92 : 0.85) },
          paisagem && { width: Math.min(600, width - 32) },
          central && FOLHA_CENTRAL.folha,
        ]}
        accessibilityViewIsModal
      >
        {central ? null : <View style={styles.alca} />}

        <View style={styles.cabecalho}>
          <View style={[styles.capa, { width: larguraCapa, aspectRatio: proporcao }]}>
            {dados.imagem ? (
              <Image source={{ uri: dados.imagem }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
            ) : (
              <Ionicons name="film-outline" size={28} color={cores.textoSecundario} />
            )}
            {dados.visto ? (
              <View style={styles.visto}>
                <Ionicons name="checkmark" size={12} color="#fff" />
              </View>
            ) : null}
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            {dados.sobretitulo ? <Text style={styles.sobretitulo} numberOfLines={1}>{dados.sobretitulo}</Text> : null}
            <Text style={styles.titulo} numberOfLines={3}>{dados.titulo}</Text>
            {dados.detalhes.length ? <Text style={styles.detalhe}>{dados.detalhes.join(' · ')}</Text> : null}
            {dados.nota ? (
              <View style={styles.linha}>
                <Ionicons name="star" size={13} color={cores.favorito} />
                <Text style={styles.detalhe}>{dados.nota}</Text>
              </View>
            ) : null}
            {dados.fonte ? (
              <View style={styles.linha}>
                <Ionicons name="server-outline" size={13} color={cores.textoSecundario} />
                <Text style={styles.detalhe} numberOfLines={1}>{dados.fonte}</Text>
              </View>
            ) : null}
          </View>
          <Pressable onPress={fechar} hitSlop={12} accessibilityLabel="Fechar">
            <Ionicons name="close-circle" size={28} color={cores.textoSecundario} />
          </Pressable>
        </View>

        <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 14 }} showsVerticalScrollIndicator={false}>
          {dados.progresso ? (
            <View style={styles.caixa}>
              <Text style={styles.rotulo}>{dados.legendaProgresso ?? 'Em andamento'}</Text>
              <View style={styles.barra}>
                <View style={[styles.barraCheia, { width: `${Math.min(1, dados.progresso) * 100}%` }]} />
              </View>
            </View>
          ) : null}

          {dados.generos?.length ? (
            <View style={styles.generos}>
              {dados.generos.slice(0, 6).map((g) => (
                <View key={g} style={styles.genero}>
                  <Text style={styles.generoTexto}>{g}</Text>
                </View>
              ))}
            </View>
          ) : null}

          <Text style={[styles.descricao, !dados.descricao && { fontStyle: 'italic' }]}>
            {dados.descricao?.trim() || 'Sem sinopse disponível.'}
          </Text>
        </ScrollView>

        <View style={styles.acoes}>
          {dados.acoes.map((a) => (
            <Pressable
              key={a.texto}
              onPress={() => executar(a)}
              style={({ pressed }) => [styles.acao, a.destaque && styles.acaoDestaque, pressed && { opacity: 0.6 }]}
              accessibilityRole="button"
            >
              <Ionicons name={a.icone} size={20} color={a.destaque ? '#fff' : cores.texto} />
              <Text style={[styles.acaoTexto, a.destaque && { color: '#fff' }]}>{a.texto}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  fundo: { flex: 1, backgroundColor: cores.veu, justifyContent: 'flex-end' },
  folha: {
    backgroundColor: cores.superficie,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 14,
  },
  alca: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: cores.borda },
  cabecalho: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  capa: {
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: cores.fundo,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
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
  sobretitulo: { color: cores.textoSecundario, fontSize: 12, fontWeight: '600' },
  titulo: { color: cores.texto, fontSize: 19, fontWeight: '700' },
  detalhe: { color: cores.textoSecundario, fontSize: 13 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  caixa: { backgroundColor: cores.fundo, borderRadius: 12, padding: 12, gap: 8 },
  rotulo: { color: cores.texto, fontSize: 13, fontWeight: '600' },
  barra: { height: 4, borderRadius: 2, backgroundColor: cores.borda, overflow: 'hidden' },
  barraCheia: { height: 4, backgroundColor: cores.erro },
  generos: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  genero: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: cores.fundo },
  generoTexto: { color: cores.textoSecundario, fontSize: 12, fontWeight: '500' },
  descricao: { color: cores.texto, fontSize: 14, lineHeight: 20 },
  acoes: { flexDirection: 'row', gap: 8 },
  acao: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: cores.fundo,
  },
  // O botão principal (Assistir/Continuar) fica maior que os outros.
  acaoDestaque: { backgroundColor: cores.destaque, flex: 2 },
  acaoTexto: { color: cores.texto, fontSize: 15, fontWeight: '600' },
}));
