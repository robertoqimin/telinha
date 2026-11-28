import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { cores, criarEstilos, useTemaAtual } from '../theme';

type Props = {
  visivel: boolean;
  titulo: string;
  valorInicial: string;
  onConfirmar: (nome: string) => void;
  onFechar: () => void;
};

/** Caixa para digitar um nome (o Alert.prompt só existe no iPhone). */
export function PedirNome({ visivel, titulo, valorInicial, onConfirmar, onFechar }: Props) {
  useTemaAtual();
  return (
    <Modal
      visible={visivel}
      transparent
      animationType="fade"
      onRequestClose={onFechar}
      supportedOrientations={['portrait', 'landscape']}
    >
      {visivel ? (
        <Conteudo titulo={titulo} valorInicial={valorInicial} onConfirmar={onConfirmar} onFechar={onFechar} />
      ) : null}
    </Modal>
  );
}

function Conteudo({ titulo, valorInicial, onConfirmar, onFechar }: Omit<Props, 'visivel'>) {
  useTemaAtual();
  const [nome, setNome] = useState(valorInicial);
  const confirmar = () => {
    if (nome.trim()) onConfirmar(nome.trim());
    onFechar();
  };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fundo}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onFechar} accessibilityLabel="Fechar" />
      <View style={styles.caixa}>
        <Text style={styles.titulo}>{titulo}</Text>
        <TextInput
          value={nome}
          onChangeText={setNome}
          onSubmitEditing={confirmar}
          autoFocus
          selectTextOnFocus
          returnKeyType="done"
          style={styles.input}
          placeholderTextColor={cores.textoSecundario}
        />
        <View style={styles.botoes}>
          <Pressable onPress={onFechar} style={styles.botao} hitSlop={8}>
            <Text style={styles.cancelar}>Cancelar</Text>
          </Pressable>
          <Pressable onPress={confirmar} style={styles.botao} hitSlop={8}>
            <Text style={styles.ok}>Salvar</Text>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = criarEstilos((cores) => ({
  fundo: { flex: 1, backgroundColor: cores.veu, justifyContent: 'center', padding: 24 },
  caixa: { backgroundColor: cores.superficie, borderRadius: 14, padding: 18, gap: 14 },
  titulo: { color: cores.texto, fontSize: 17, fontWeight: '600' },
  input: {
    color: cores.texto,
    fontSize: 16,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: cores.fundo,
  },
  botoes: { flexDirection: 'row', justifyContent: 'flex-end', gap: 20 },
  botao: { paddingVertical: 6 },
  cancelar: { color: cores.textoSecundario, fontSize: 15, fontWeight: '600' },
  ok: { color: cores.destaque, fontSize: 15, fontWeight: '600' },
}));
