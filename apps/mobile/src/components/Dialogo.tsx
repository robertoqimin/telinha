import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { FOLHA_CENTRAL, useFolhaCentral } from './folhaCentral';

type Pedido = {
  titulo: string;
  mensagem?: string;
  /** Texto do botão principal (ex.: "Limpar"). Sem ele, só aparece "Ok". */
  confirmar?: string;
  /** Ação que apaga ou remove: botão em vermelho. */
  perigo?: boolean;
  acao?: () => void;
};

const useDialogo = create<{ pedido?: Pedido }>(() => ({}));
const fechar = () => useDialogo.setState({ pedido: undefined });

/** Pergunta antes de uma ação (no visual do app, em vez do alerta branco do sistema). */
export function perguntar(p: Required<Pick<Pedido, 'titulo' | 'confirmar' | 'acao'>> & Pick<Pedido, 'mensagem' | 'perigo'>) {
  useDialogo.setState({ pedido: p });
}

/** Aviso com um botão "Ok". `depois` roda quando a pessoa fecha. */
export function avisar(titulo: string, mensagem?: string, depois?: () => void) {
  useDialogo.setState({ pedido: { titulo, mensagem, acao: depois } });
}

/** Fica uma vez no layout raiz. Sobe de baixo, no mesmo formato da folha de opções (no computador, no meio da tela). */
export function Dialogo() {
  useTemaAtual();
  const pedido = useDialogo((s) => s.pedido);
  const margens = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const central = useFolhaCentral();
  if (!pedido) return null;

  const paisagem = width > height;
  const pergunta = !!pedido.confirmar;
  const ok = () => {
    fechar();
    pedido.acao?.();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={fechar} statusBarTranslucent supportedOrientations={['portrait', 'landscape']}>
      <View style={[styles.fundo, paisagem && { alignItems: 'center' }, central && FOLHA_CENTRAL.fundo]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={pergunta ? fechar : ok} accessibilityLabel="Fechar" />
        <View
          style={[styles.folha, { paddingBottom: 12 + margens.bottom }, paisagem && { width: Math.min(520, width - 32) }, central && FOLHA_CENTRAL.folha]}
          accessibilityViewIsModal
          accessibilityRole="alert"
        >
          {central ? null : <View style={styles.alca} />}
          <Text style={styles.titulo}>{pedido.titulo}</Text>
          {pedido.mensagem ? <Text style={styles.mensagem}>{pedido.mensagem}</Text> : null}
          <Pressable
            onPress={ok}
            style={({ pressed }) => [styles.botao, { backgroundColor: pedido.perigo ? cores.erro : cores.destaque }, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
          >
            <Text style={styles.textoPrincipal}>{pedido.confirmar ?? 'Ok'}</Text>
          </Pressable>
          {pergunta ? (
            <Pressable onPress={fechar} style={({ pressed }) => [styles.cancelar, pressed && { opacity: 0.6 }]} accessibilityRole="button">
              <Text style={styles.cancelarTexto}>Cancelar</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = criarEstilos((cores) => ({
  fundo: { flex: 1, backgroundColor: cores.veu, justifyContent: 'flex-end' },
  folha: {
    backgroundColor: cores.superficie,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
  },
  alca: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: cores.borda, marginBottom: 4 },
  titulo: { color: cores.texto, fontSize: 18, fontWeight: '700', paddingHorizontal: 4 },
  mensagem: { color: cores.textoSecundario, fontSize: 14, lineHeight: 20, paddingHorizontal: 4, marginBottom: 4 },
  botao: { alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 12, marginTop: 4 },
  textoPrincipal: { color: '#fff', fontSize: 16, fontWeight: '600' },
  cancelar: { alignItems: 'center', paddingVertical: 14, borderRadius: 12 },
  cancelarTexto: { color: cores.textoSecundario, fontSize: 16, fontWeight: '600' },
}));
