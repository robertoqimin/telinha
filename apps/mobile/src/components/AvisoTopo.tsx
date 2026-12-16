import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, Text, View } from 'react-native';
import { cores, criarEstilos, useTemaAtual } from '../theme';

type Acao = { rotulo: string; onPress: () => void; principal?: boolean };

/**
 * Faixa de aviso não bloqueante, ex.: sem internet mas com canais em cache, ou versão nova do app.
 * Com `acoes`, ganha botões à direita (o principal em destaque).
 */
export function AvisoTopo({
  texto,
  icone = 'cloud-offline-outline',
  acoes,
}: {
  texto?: string;
  icone?: ComponentProps<typeof Ionicons>['name'];
  acoes?: Acao[];
}) {
  useTemaAtual();
  if (!texto) return null;
  return (
    <View style={styles.faixa} accessibilityRole="alert">
      <Ionicons name={icone} size={16} color={cores.texto} />
      <Text style={styles.texto}>{texto}</Text>
      {acoes?.map((a) => (
        <Pressable
          key={a.rotulo}
          onPress={a.onPress}
          hitSlop={6}
          style={({ pressed }) => [styles.botao, a.principal && styles.principal, pressed && { opacity: 0.6 }]}
          accessibilityRole="button"
        >
          <Text style={[styles.botaoTexto, a.principal && { color: '#fff' }]}>{a.rotulo}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  faixa: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: cores.avisoFundo,
  },
  texto: { color: cores.texto, fontSize: 13, flex: 1 },
  botao: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  principal: { backgroundColor: cores.destaque },
  botaoTexto: { color: cores.texto, fontSize: 13, fontWeight: '600' },
}));
