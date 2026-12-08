import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSemImagem } from '../hooks/useSemImagem';
import { cores } from '../theme';
import { abrirNoTocadorExterno, temTocadorExterno } from '../tocadorExterno';

type Props = {
  /** Link que está tocando. Ao trocar de link a conferência recomeça. */
  url: string;
  titulo: string;
  headers?: Record<string, string>;
};

/**
 * Aviso no player quando o vídeo toca só com som (formato que o computador não mostra, como HEVC).
 * No desktop oferece abrir no mpv ou no VLC. No celular nunca aparece.
 */
export function AvisoSemImagem({ url, titulo, headers }: Props) {
  const semImagem = useSemImagem(url);
  // Fechar e a mensagem valem só para o link em que aconteceram: outro canal mostra o aviso de novo.
  const [fechadoEm, setFechadoEm] = useState<string>();
  const [resposta, setResposta] = useState<{ url: string; texto: string }>();
  const mensagem = resposta?.url === url ? resposta.texto : undefined;

  if (!semImagem || fechadoEm === url) return null;

  async function abrirFora() {
    const usado = await abrirNoTocadorExterno(url, { titulo, headers }).catch(() => null);
    setResposta({ url, texto: usado ? `Abrindo no ${usado}…` : 'Não achei o mpv nem o VLC. Instale um deles e tente de novo.' });
  }

  return (
    <View style={styles.caixa} accessibilityRole="alert">
      <Ionicons name="eye-off-outline" size={20} color="#fff" />
      <View style={styles.textos}>
        <Text style={styles.titulo}>Só o som está tocando</Text>
        <Text style={styles.texto}>
          {mensagem ??
            (temTocadorExterno
              ? 'Este canal usa um formato de vídeo que o app ainda não mostra no computador.'
              : 'Este canal usa um formato de vídeo que este navegador não mostra.')}
        </Text>
      </View>
      {temTocadorExterno && !mensagem ? (
        <Pressable
          onPress={abrirFora}
          style={({ pressed }) => [styles.botao, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
        >
          <Text style={styles.botaoTexto}>Abrir no mpv ou VLC</Text>
        </Pressable>
      ) : null}
      <Pressable onPress={() => setFechadoEm(url)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Fechar aviso">
        <Ionicons name="close" size={20} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  caixa: {
    position: 'absolute',
    top: 72,
    alignSelf: 'center',
    maxWidth: 560,
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(20,23,28,0.92)',
  },
  textos: { flexShrink: 1, gap: 2 },
  titulo: { color: '#fff', fontWeight: '700', fontSize: 14 },
  texto: { color: '#c3c8cf', fontSize: 13 },
  botao: { backgroundColor: cores.destaque, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  botaoTexto: { color: '#fff', fontWeight: '600', fontSize: 13 },
});
