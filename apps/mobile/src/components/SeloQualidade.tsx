import { StyleSheet, Text, View } from 'react-native';

/**
 * Resolução que está tocando ("1080p"), nos controles do player. Nos dados móveis, quando o vídeo
 * passa do limite e não tem versão menor, avisa que ele gasta mais internet.
 */
export function SeloQualidade({ rotulo, semVersaoMenor }: { rotulo?: string; semVersaoMenor?: boolean }) {
  if (!rotulo) return null;
  return (
    <View
      style={[styles.selo, semVersaoMenor && styles.aviso]}
      accessibilityLabel={semVersaoMenor ? `Qualidade ${rotulo}, sem versão menor para economizar dados` : `Qualidade ${rotulo}`}
    >
      <Text style={styles.texto}>{semVersaoMenor ? `${rotulo} · sem versão menor` : rotulo}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  selo: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.18)' },
  aviso: { backgroundColor: 'rgba(240,160,40,0.85)' },
  texto: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
});
