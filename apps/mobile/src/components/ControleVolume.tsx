import { Ionicons } from '@expo/vector-icons';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { escuro as cores } from '../theme';
import { iconeVolume, PASSO_VOLUME, type Volume } from '../hooks/useVolume';

const LARGURA = 96;

/**
 * Alto-falante (tira e põe o som) e, no computador, a barra de volume ao lado: clicar ou arrastar
 * na barra muda o volume, e a roda do mouse por cima também. No celular fica só o botão.
 */
export function ControleVolume({ volume, aoMexer }: { volume: Volume; aoMexer?: () => void }) {
  const { nivel, mudo, alternarMudo } = volume;
  return (
    <View style={styles.linha}>
      <Pressable
        onPress={() => {
          aoMexer?.();
          alternarMudo();
        }}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={mudo ? 'Ligar o som' : 'Tirar o som'}
        style={({ pressed }) => [styles.botao, pressed && { opacity: 0.6 }]}
      >
        <Ionicons name={iconeVolume(nivel)} size={22} color="#fff" />
      </Pressable>
      {Platform.OS === 'web' ? <Barra volume={volume} aoMexer={aoMexer} /> : null}
    </View>
  );
}

function Barra({ volume, aoMexer }: { volume: Volume; aoMexer?: () => void }) {
  const { nivel, mudar } = volume;
  const caixa = useRef<ComponentRef<typeof View>>(null);
  const [arrastando, setArrastando] = useState(false);
  // As funções mais novas para os listeners do DOM, que são ligados uma vez só.
  const atual = useRef({ mudar, aoMexer, nivel });
  useEffect(() => {
    atual.current = { mudar, aoMexer, nivel };
  });

  useEffect(() => {
    // No react-native-web a ref da View é o próprio elemento do DOM.
    const el = caixa.current as unknown as HTMLElement | null;
    if (!el) return;
    const paraNivel = (x: number) => {
      const r = el.getBoundingClientRect();
      return (x - r.left) / r.width;
    };
    // O arrasto segue o mouse pela janela inteira até soltar: dá para passar das pontas da barra
    // (e a captura do ponteiro se perdia no meio do caminho).
    function aoMover(e: PointerEvent) {
      atual.current.aoMexer?.();
      atual.current.mudar(paraNivel(e.clientX));
    }
    // Soltar fora da barra vira um clique no vídeo por baixo, que esconderia os controles: o clique
    // que vem logo depois de um arrasto fica com a barra.
    function engolirClique(e: MouseEvent) {
      e.stopPropagation();
      e.preventDefault();
    }
    function aoSoltar() {
      window.removeEventListener('pointermove', aoMover);
      window.removeEventListener('pointerup', aoSoltar);
      window.removeEventListener('pointercancel', aoSoltar);
      setArrastando(false);
      window.addEventListener('click', engolirClique, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', engolirClique, { capture: true }), 0);
    }
    function aoApertar(e: PointerEvent) {
      if (e.button !== 0) return;
      e.preventDefault();
      setArrastando(true);
      aoMover(e);
      window.addEventListener('pointermove', aoMover);
      window.addEventListener('pointerup', aoSoltar);
      window.addEventListener('pointercancel', aoSoltar);
    }
    function aoRolar(e: WheelEvent) {
      e.preventDefault();
      atual.current.aoMexer?.();
      atual.current.mudar(atual.current.nivel + (e.deltaY < 0 ? PASSO_VOLUME : -PASSO_VOLUME));
    }
    el.addEventListener('pointerdown', aoApertar);
    el.addEventListener('wheel', aoRolar, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', aoApertar);
      el.removeEventListener('wheel', aoRolar);
      aoSoltar();
    };
  }, []);

  const porcento = Math.round(nivel * 100);
  return (
    <View
      ref={caixa}
      style={styles.area}
      // Fica com o toque: sem isto ele passa para o vídeo por baixo, que esconde os controles.
      onStartShouldSetResponder={() => true}
      accessibilityRole="adjustable"
      accessibilityLabel={`Volume ${porcento}%`}
      accessibilityValue={{ min: 0, max: 100, now: porcento }}
    >
      <View style={styles.trilho}>
        <View style={[styles.cheio, { width: `${porcento}%` }]} />
      </View>
      <View
        pointerEvents="none"
        style={[styles.bolinha, arrastando && styles.bolinhaGrande, { left: nivel * LARGURA - 6 }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  botao: { padding: 7, borderRadius: 20 },
  // Área de clique mais alta que o trilho, para não precisar acertar a linha fina.
  area: { width: LARGURA, height: 24, justifyContent: 'center', marginRight: 6, cursor: 'pointer' },
  trilho: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  cheio: { height: 4, backgroundColor: cores.destaque },
  bolinha: { position: 'absolute', top: 6, width: 12, height: 12, borderRadius: 6, backgroundColor: '#fff' },
  bolinhaGrande: { transform: [{ scale: 1.25 }] },
});
