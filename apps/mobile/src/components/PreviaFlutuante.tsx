// Cartão que cresce sobre o pôster quando o mouse para em cima (só no computador), no estilo dos
// catálogos de streaming: imagem larga, título, botões, nota, ano/duração e sinopse.
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { create } from 'zustand';
import { temBarraSuperior } from '../tamanhos';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { AcaoItem, DadosItem } from './InfoItem';

/** Tempo com o mouse parado no pôster até o cartão abrir. */
const ESPERA_MS = 550;
/** Folga para o mouse sair do pôster e entrar no cartão (que fica por cima) sem ele fechar. */
const FOLGA_MS = 80;
const LARGURA = 340;
const MARGEM = 12;
/** Altura da barra superior: o cartão não passa por baixo dela. */
const TOPO = 72;

type Retangulo = { x: number; y: number; largura: number; altura: number };
type Previa = { dados: DadosItem; abrir: () => void; alvo: Retangulo };

/** O pôster dono do cartão aberto: só ele segura o cartão quando o mouse volta para ele. */
let dono: unknown = null;

const usePrevia = create<{ previa?: Previa }>(() => ({}));
let fechamento: ReturnType<typeof setTimeout> | undefined;
/**
 * O mouse está no cartão. O React avisa a entrada no cartão antes de o pôster (por baixo) avisar
 * a saída, então a saída do pôster não pode fechar o cartão por conta própria.
 */
let sobreOCartao = false;

function fecharPrevia() {
  clearTimeout(fechamento);
  sobreOCartao = false;
  dono = null;
  if (usePrevia.getState().previa) usePrevia.setState({ previa: undefined });
}
function fecharDaquiAPouco() {
  clearTimeout(fechamento);
  fechamento = setTimeout(fecharPrevia, FOLGA_MS);
}
function entrouNoCartao() {
  sobreOCartao = true;
  clearTimeout(fechamento);
}
function saiuDoCartao() {
  sobreOCartao = false;
  fecharDaquiAPouco();
}

type PropsDeHover = {
  ref?: (el: unknown) => void;
  onHoverIn?: () => void;
  onHoverOut?: () => void;
};

/**
 * Props para o Pressable do pôster. `obterDados` só roda quando o cartão vai abrir.
 * No celular (ou na janela estreita, sem barra superior) não faz nada.
 */
export function usePreviaAoPassar(obterDados: () => DadosItem, abrir: () => void): PropsDeHover {
  const { width } = useWindowDimensions();
  const ativo = temBarraSuperior(width);
  const elemento = useRef<HTMLElement | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // As funções mudam a cada render; o temporizador lê sempre as mais novas.
  const atuais = useRef({ obterDados, abrir });
  useEffect(() => {
    atuais.current = { obterDados, abrir };
  });

  useEffect(() => () => clearTimeout(espera.current), []);

  const ref = useCallback((el: unknown) => {
    elemento.current = el as HTMLElement | null;
  }, []);

  if (!ativo) return {};
  return {
    ref,
    onHoverIn: () => {
      // Voltar ao próprio pôster mantém o cartão; entrar em outro pôster deixa o cartão fechar logo.
      if (dono === elemento.current) clearTimeout(fechamento);
      clearTimeout(espera.current);
      espera.current = setTimeout(() => {
        const el = elemento.current;
        if (!el?.isConnected) return;
        const r = el.getBoundingClientRect();
        clearTimeout(fechamento);
        sobreOCartao = false;
        dono = el;
        usePrevia.setState({
          previa: {
            dados: atuais.current.obterDados(),
            abrir: atuais.current.abrir,
            alvo: { x: r.left, y: r.top, largura: r.width, altura: r.height },
          },
        });
      }, ESPERA_MS);
    },
    onHoverOut: () => {
      clearTimeout(espera.current);
      if (!sobreOCartao) fecharDaquiAPouco();
    },
  };
}

/** Fica uma vez no layout raiz. */
export function PreviaFlutuante() {
  const previa = usePrevia((s) => s.previa);

  // Rolar a página, mudar o tamanho da janela ou trocar de aba deixaria o cartão fora do lugar.
  useEffect(() => {
    if (Platform.OS !== 'web' || !previa) return;
    const opcoes = { capture: true, passive: true } as const;
    window.addEventListener('wheel', fecharPrevia, opcoes);
    window.addEventListener('scroll', fecharPrevia, opcoes);
    window.addEventListener('resize', fecharPrevia);
    window.addEventListener('blur', fecharPrevia);
    return () => {
      window.removeEventListener('wheel', fecharPrevia, opcoes);
      window.removeEventListener('scroll', fecharPrevia, opcoes);
      window.removeEventListener('resize', fecharPrevia);
      window.removeEventListener('blur', fecharPrevia);
    };
  }, [previa]);

  if (Platform.OS !== 'web' || !previa) return null;
  return <Cartao key={`${previa.dados.titulo}-${previa.alvo.x}-${previa.alvo.y}`} previa={previa} />;
}

function Cartao({ previa }: { previa: Previa }) {
  useTemaAtual();
  const { dados, alvo, abrir } = previa;
  const { width: janelaL, height: janelaA } = useWindowDimensions();
  const [altura, setAltura] = useState(0);
  const [entrada] = useState(() => new Animated.Value(0));

  const largura = Math.min(LARGURA, janelaL - MARGEM * 2);
  // Centralizado no pôster, um pouco acima dele, sem sair da janela.
  const esquerda = Math.min(Math.max(alvo.x + alvo.largura / 2 - largura / 2, MARGEM), janelaL - largura - MARGEM);
  const topoDesejado = alvo.y - 24;
  const topo = Math.max(TOPO, Math.min(topoDesejado, janelaA - altura - MARGEM));

  useEffect(() => {
    if (altura) Animated.timing(entrada, { toValue: 1, duration: 170, useNativeDriver: false }).start();
  }, [altura, entrada]);

  function executar(acao: () => void) {
    fecharPrevia();
    acao();
  }

  const imagem = dados.imagemLarga ?? dados.imagem;
  const principal = dados.acoes.find((a) => a.destaque) ?? dados.acoes[0];
  const outras = dados.acoes.filter((a) => a !== principal);

  return (
    <Animated.View
      // O cartão fica fixo na janela, por cima das faixas (que cortam o que sai delas).
      style={[
        styles.cartao,
        {
          position: 'fixed' as 'absolute',
          left: esquerda,
          top: topo,
          width: largura,
          opacity: entrada,
          transform: [{ scale: entrada.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }],
        },
      ]}
      onLayout={(e) => setAltura(e.nativeEvent.layout.height)}
      onPointerEnter={entrouNoCartao}
      onPointerLeave={saiuDoCartao}
    >
      <Pressable onPress={() => executar(abrir)} accessibilityRole="button" accessibilityLabel={`Abrir ${dados.titulo}`}>
        <View style={styles.imagem}>
          {imagem && dados.imagemContida ? (
            <Image source={{ uri: imagem }} style={styles.logo} contentFit="contain" transition={120} />
          ) : imagem ? (
            <Image
              source={{ uri: imagem }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              contentPosition={dados.imagemLarga ? 'center' : 'top'}
              // A imagem larga pode demorar; enquanto isso, o pôster (já carregado na faixa).
              placeholder={dados.imagemLarga && dados.imagem ? { uri: dados.imagem } : undefined}
              placeholderContentFit="cover"
              transition={120}
            />
          ) : (
            <Ionicons name="film-outline" size={36} color={cores.textoSecundario} />
          )}
          {dados.progresso ? (
            <View style={styles.barra}>
              <View style={[styles.barraCheia, { width: `${Math.min(1, dados.progresso) * 100}%` }]} />
            </View>
          ) : null}
        </View>
      </Pressable>

      <View style={styles.corpo}>
        <View style={{ gap: 2 }}>
          {dados.sobretitulo ? <Text style={styles.sobretitulo} numberOfLines={1}>{dados.sobretitulo}</Text> : null}
          {/* O título leva à página do item (episódios, detalhes); o play continua tocando direto. */}
          <Pressable
            onPress={() => executar(dados.abrirPagina ?? abrir)}
            accessibilityRole="link"
            accessibilityLabel={`Página de ${dados.titulo}`}
            style={{ alignSelf: 'flex-start' }}
          >
            {(estado) => (
              <Text
                style={[styles.titulo, 'hovered' in estado && estado.hovered && { textDecorationLine: 'underline' }]}
                numberOfLines={2}
              >
                {dados.titulo}
              </Text>
            )}
          </Pressable>
        </View>

        <View style={styles.botoes}>
          {principal ? <Botao acao={principal} destaque onPress={() => executar(principal.acao)} /> : null}
          {outras.map((a) => (
            <Botao key={a.texto} acao={a} onPress={() => executar(a.acao)} />
          ))}
        </View>

        {dados.legendaProgresso && dados.progresso ? (
          <Text style={styles.progresso} numberOfLines={1}>{dados.legendaProgresso}</Text>
        ) : null}

        <View style={styles.linha}>
          {dados.nota ? (
            <View style={styles.nota}>
              <Ionicons name="star" size={13} color={cores.favorito} />
              <Text style={styles.notaTexto}>{dados.nota}</Text>
            </View>
          ) : null}
          {dados.detalhes.map((d) => (
            <Text key={d} style={styles.detalhe}>{d}</Text>
          ))}
          {dados.visto ? (
            <View style={styles.nota}>
              <Ionicons name="checkmark-circle" size={14} color={cores.noAr} />
              <Text style={styles.detalhe}>Assistido</Text>
            </View>
          ) : null}
        </View>

        {dados.generos?.length ? (
          <Text style={styles.generos} numberOfLines={1}>{dados.generos.slice(0, 4).join(' · ')}</Text>
        ) : null}

        {dados.descricao?.trim() ? (
          <Text style={styles.descricao} numberOfLines={4}>{dados.descricao.trim()}</Text>
        ) : null}
      </View>
    </Animated.View>
  );
}

function Botao({ acao, destaque, onPress }: { acao: AcaoItem; destaque?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={acao.texto}
      // O texto aparece ao parar o mouse no botão (title do HTML).
      {...({ title: acao.texto } as object)}
      style={(estado) => {
        // O react-native-web informa `hovered`; os tipos do React Native não.
        const sobre = 'hovered' in estado && !!estado.hovered;
        return [
          styles.botao,
          destaque ? styles.botaoDestaque : styles.botaoComum,
          sobre && !destaque && { backgroundColor: cores.borda },
          sobre && destaque && { opacity: 0.88 },
          estado.pressed && { opacity: 0.6 },
        ];
      }}
    >
      <Ionicons name={acao.icone} size={destaque ? 24 : 22} color={destaque ? '#000' : cores.texto} />
    </Pressable>
  );
}

const styles = criarEstilos((cores) => ({
  cartao: {
    zIndex: 1000,
    backgroundColor: cores.superficie,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
    boxShadow: '0 18px 48px rgba(0,0,0,0.55)',
  },
  imagem: {
    aspectRatio: 16 / 9,
    backgroundColor: cores.fundo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: { width: '60%', height: '62%' },
  barra: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(255,255,255,0.25)' },
  barraCheia: { height: 4, backgroundColor: cores.erro },
  corpo: { padding: 16, gap: 12 },
  sobretitulo: { color: cores.textoSecundario, fontSize: 12, fontWeight: '600' },
  titulo: { color: cores.texto, fontSize: 20, fontWeight: '800', lineHeight: 25 },
  botoes: { flexDirection: 'row', gap: 10 },
  botao: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  botaoDestaque: { backgroundColor: '#fff' },
  botaoComum: { backgroundColor: cores.fundo, borderWidth: StyleSheet.hairlineWidth, borderColor: cores.borda },
  progresso: { color: cores.textoSecundario, fontSize: 12, fontWeight: '600' },
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 4 },
  nota: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  notaTexto: { color: cores.texto, fontSize: 13, fontWeight: '700' },
  detalhe: { color: cores.textoSecundario, fontSize: 13, fontWeight: '600' },
  generos: { color: cores.textoSecundario, fontSize: 12 },
  descricao: { color: cores.texto, fontSize: 13, lineHeight: 19, fontWeight: '500' },
}));
