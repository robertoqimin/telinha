import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentProps } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { FOLHA_CENTRAL, useFolhaCentral } from './folhaCentral';

export type Opcao = {
  texto: string;
  /** Linha menor embaixo do texto, explicando a opção. */
  descricao?: string;
  icone?: ComponentProps<typeof Ionicons>['name'];
  /** Ações que apagam ou removem: texto e ícone em vermelho. */
  perigo?: boolean;
  acao: () => void;
};

type Pedido = { titulo: string; mensagem?: string; opcoes: Opcao[] };

const useFolha = create<{ pedido?: Pedido }>(() => ({}));

/**
 * Mostra um menu de opções que sobe de baixo da tela.
 * Substitui o Alert do Android, que mostra no máximo 3 botões.
 */
export function mostrarOpcoes(titulo: string, opcoes: Opcao[], mensagem?: string) {
  useFolha.setState({ pedido: { titulo, mensagem, opcoes } });
}

const fechar = () => useFolha.setState({ pedido: undefined });

/** Fica uma vez no layout raiz. */
export function FolhaOpcoes() {
  useTemaAtual();
  const pedido = useFolha((s) => s.pedido);
  return (
    <Modal
      visible={!!pedido}
      transparent
      animationType="fade"
      onRequestClose={fechar}
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
    >
      {pedido ? <Conteudo pedido={pedido} /> : null}
    </Modal>
  );
}

function Conteudo({ pedido }: { pedido: Pedido }) {
  useTemaAtual();
  const margens = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const paisagem = width > height;
  const central = useFolhaCentral();

  function escolher(o: Opcao) {
    fechar();
    // Deixa o menu fechar antes de abrir outra tela ou outro menu.
    setTimeout(o.acao, 150);
  }

  return (
    <View style={[styles.fundo, paisagem && { alignItems: 'center' }, central && FOLHA_CENTRAL.fundo]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={fechar} accessibilityLabel="Fechar" />
      <View
        style={[
          styles.folha,
          { paddingBottom: 12 + margens.bottom, maxHeight: height * 0.85 },
          paisagem && { width: Math.min(520, width - 32) },
          central && FOLHA_CENTRAL.folha,
        ]}
        accessibilityViewIsModal
      >
        {central ? null : <View style={styles.alca} />}
        <Text style={styles.titulo} numberOfLines={2}>{pedido.titulo}</Text>
        {pedido.mensagem ? <Text style={styles.mensagem} numberOfLines={2}>{pedido.mensagem}</Text> : null}
        <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 8 }}>
          {pedido.opcoes.map((o) => {
            const cor = o.perigo ? cores.erro : cores.texto;
            return (
              <Pressable
                key={o.texto}
                onPress={() => escolher(o)}
                style={({ pressed }) => [styles.opcao, pressed && { opacity: 0.6 }]}
                accessibilityRole="button"
                accessibilityLabel={o.descricao ? `${o.texto}. ${o.descricao}` : o.texto}
              >
                {o.icone ? (
                  <View style={[styles.icone, o.perigo && { backgroundColor: cores.erroFundo }]}>
                    <Ionicons name={o.icone} size={20} color={o.perigo ? cores.erro : cores.destaque} />
                  </View>
                ) : null}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.texto, { color: cor }]}>{o.texto}</Text>
                  {o.descricao ? <Text style={styles.descricao}>{o.descricao}</Text> : null}
                </View>
                {!o.perigo ? <Ionicons name="chevron-forward" size={18} color={cores.textoSecundario} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
        <Pressable onPress={fechar} style={({ pressed }) => [styles.cancelar, pressed && { opacity: 0.6 }]} accessibilityRole="button">
          <Text style={styles.cancelarTexto}>Cancelar</Text>
        </Pressable>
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
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
  },
  alca: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: cores.borda, marginBottom: 4 },
  titulo: { color: cores.texto, fontSize: 18, fontWeight: '700', paddingHorizontal: 4 },
  mensagem: { color: cores.textoSecundario, fontSize: 13, paddingHorizontal: 4, marginTop: -4 },
  opcao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: cores.fundo,
  },
  icone: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: cores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texto: { fontSize: 16, fontWeight: '600' },
  descricao: { color: cores.textoSecundario, fontSize: 12, marginTop: 2 },
  cancelar: { alignItems: 'center', paddingVertical: 14, borderRadius: 12, marginTop: 2 },
  cancelarTexto: { color: cores.textoSecundario, fontSize: 16, fontWeight: '600' },
}));
