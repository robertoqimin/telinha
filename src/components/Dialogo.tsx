import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { create } from 'zustand';
import { cores, criarEstilos, useTemaAtual } from '../theme';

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

/** Fica uma vez no layout raiz. */
export function Dialogo() {
  useTemaAtual();
  const pedido = useDialogo((s) => s.pedido);
  const { width } = useWindowDimensions();
  if (!pedido) return null;

  const pergunta = !!pedido.confirmar;
  const ok = () => {
    fechar();
    pedido.acao?.();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={fechar} statusBarTranslucent supportedOrientations={['portrait', 'landscape']}>
      <View style={styles.fundo}>
        <Pressable style={StyleSheet.absoluteFill} onPress={pergunta ? fechar : ok} accessibilityLabel="Fechar" />
        <View style={[styles.caixa, { width: Math.min(400, width - 48) }]} accessibilityViewIsModal accessibilityRole="alert">
          <Text style={styles.titulo}>{pedido.titulo}</Text>
          {pedido.mensagem ? <Text style={styles.mensagem}>{pedido.mensagem}</Text> : null}
          <View style={styles.botoes}>
            {pergunta ? (
              <Pressable onPress={fechar} style={({ pressed }) => [styles.botao, styles.secundario, pressed && { opacity: 0.6 }]} accessibilityRole="button">
                <Text style={styles.textoSecundario}>Cancelar</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={ok}
              style={({ pressed }) => [styles.botao, { backgroundColor: pedido.perigo ? cores.erro : cores.destaque }, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
            >
              <Text style={styles.textoPrincipal}>{pedido.confirmar ?? 'Ok'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = criarEstilos((cores) => ({
  fundo: { flex: 1, backgroundColor: cores.veu, alignItems: 'center', justifyContent: 'center' },
  caixa: {
    backgroundColor: cores.superficie,
    borderRadius: 18,
    padding: 20,
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  titulo: { color: cores.texto, fontSize: 18, fontWeight: '700' },
  mensagem: { color: cores.textoSecundario, fontSize: 15, lineHeight: 21 },
  botoes: { flexDirection: 'row', gap: 10, marginTop: 8 },
  botao: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 13, borderRadius: 12 },
  secundario: { backgroundColor: cores.fundo },
  textoSecundario: { color: cores.texto, fontSize: 15, fontWeight: '600' },
  textoPrincipal: { color: '#fff', fontSize: 15, fontWeight: '600' },
}));
