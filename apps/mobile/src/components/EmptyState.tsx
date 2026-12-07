import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentProps } from 'react';
import { Pressable, Text, View } from 'react-native';
import { cores, criarEstilos, useTemaAtual } from '../theme';

type Props = {
  icone: ComponentProps<typeof Ionicons>['name'];
  titulo: string;
  texto?: string;
  acao?: { rotulo: string; onPress: () => void };
};

export function EmptyState({ icone, titulo, texto, acao }: Props) {
  useTemaAtual();
  return (
    <View style={styles.container}>
      <Ionicons name={icone} size={56} color={cores.textoSecundario} />
      <Text style={styles.titulo}>{titulo}</Text>
      {texto ? <Text style={styles.texto}>{texto}</Text> : null}
      {acao ? (
        <Pressable style={styles.botao} onPress={acao.onPress}>
          <Text style={styles.botaoTexto}>{acao.rotulo}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  titulo: { color: cores.texto, fontSize: 18, fontWeight: '600', textAlign: 'center' },
  texto: { color: cores.textoSecundario, fontSize: 14, textAlign: 'center' },
  botao: {
    marginTop: 8,
    backgroundColor: cores.destaque,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  botaoTexto: { color: '#fff', fontWeight: '600' },
}));
