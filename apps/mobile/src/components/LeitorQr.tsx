import Ionicons from '@expo/vector-icons/Ionicons';
import { BarcodeScanningResult, CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { escuro as cores } from '../theme';

type Props = {
  visivel: boolean;
  /** Recebe o texto do QR code. Retorna uma mensagem de erro para continuar lendo, ou nada para fechar. */
  onLido: (texto: string) => string | void;
  onFechar: () => void;
};

/**
 * Ler QR code só no celular: no computador seria pela webcam, segurando o celular com o código
 * na frente dela. Lá é mais fácil colar o link.
 */
export const LER_QR = Platform.OS !== 'web';

/** Câmera em tela cheia que lê um QR code (ex.: o link de uma lista). */
export function LeitorQr({ visivel, onLido, onFechar }: Props) {
  return (
    <Modal
      visible={visivel}
      animationType="slide"
      onRequestClose={onFechar}
      presentationStyle="fullScreen"
      supportedOrientations={['portrait', 'landscape']}
    >
      {visivel ? <Conteudo onLido={onLido} onFechar={onFechar} /> : null}
    </Modal>
  );
}

function Conteudo({ onLido, onFechar }: Omit<Props, 'visivel'>) {
  const [permissao, pedirPermissao] = useCameraPermissions();
  const [aviso, setAviso] = useState<string>();
  // A câmera dispara o evento várias vezes por segundo; lê um código por vez.
  const ultimo = useRef<{ texto: string; em: number } | null>(null);

  function lido({ data }: BarcodeScanningResult) {
    const texto = data.trim();
    const agora = Date.now();
    if (ultimo.current && ultimo.current.texto === texto && agora - ultimo.current.em < 2500) return;
    ultimo.current = { texto, em: agora };
    const erro = onLido(texto);
    if (erro) {
      setAviso(erro);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }

  let corpo;
  if (!permissao) {
    corpo = <ActivityIndicator style={{ flex: 1 }} color={cores.texto} />;
  } else if (!permissao.granted) {
    corpo = (
      <View style={styles.centro}>
        <Ionicons name="camera-outline" size={56} color={cores.textoSecundario} />
        <Text style={styles.titulo}>Permitir a câmera</Text>
        <Text style={styles.texto}>O Telinha usa a câmera só para ler o QR code com o link da lista.</Text>
        <Pressable
          style={styles.botao}
          onPress={() => (permissao.canAskAgain ? pedirPermissao() : Linking.openSettings())}
        >
          <Text style={styles.botaoTexto}>{permissao.canAskAgain ? 'Permitir' : 'Abrir ajustes do celular'}</Text>
        </Pressable>
      </View>
    );
  } else {
    corpo = (
      <View style={{ flex: 1 }}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={lido}
        />
        <View style={styles.mira} pointerEvents="none">
          <View style={styles.quadro} />
          <Text style={styles.dica}>{aviso ?? 'Aponte para o QR code da lista'}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.tela}>
      {corpo}
      <SafeAreaView style={styles.topo} edges={['top']} pointerEvents="box-none">
        <Pressable onPress={onFechar} style={styles.fechar} hitSlop={12} accessibilityLabel="Fechar leitor de QR code">
          <Ionicons name="close" size={26} color="#fff" />
        </Pressable>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#000' },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32, backgroundColor: cores.fundo },
  titulo: { color: cores.texto, fontSize: 18, fontWeight: '600' },
  texto: { color: cores.textoSecundario, fontSize: 14, textAlign: 'center' },
  botao: { marginTop: 8, backgroundColor: cores.destaque, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10 },
  botaoTexto: { color: '#fff', fontWeight: '600' },
  mira: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 20 },
  quadro: { width: 240, height: 240, borderRadius: 20, borderWidth: 3, borderColor: '#fff' },
  dica: {
    color: '#fff',
    fontSize: 15,
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    marginHorizontal: 24,
  },
  topo: { position: 'absolute', top: 0, left: 0, right: 0, padding: 12 },
  fechar: { alignSelf: 'flex-start', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 20, padding: 6 },
});
