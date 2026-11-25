import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { cores } from '../theme';

export function Campo({ rotulo, ...props }: TextInputProps & { rotulo: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.rotulo}>{rotulo}</Text>
      <TextInput placeholderTextColor={cores.textoSecundario} style={styles.input} {...props} />
    </View>
  );
}

type BotaoProps = {
  rotulo: string;
  onPress: () => void;
  icone?: ComponentProps<typeof Ionicons>['name'];
  variante?: 'primario' | 'secundario' | 'perigo';
  carregando?: boolean;
  desativado?: boolean;
};

export function Botao({ rotulo, onPress, icone, variante = 'primario', carregando, desativado }: BotaoProps) {
  const inativo = desativado || carregando;
  return (
    <Pressable
      onPress={onPress}
      disabled={inativo}
      style={({ pressed }) => [
        styles.botao,
        variante === 'secundario' && styles.secundario,
        variante === 'perigo' && styles.perigo,
        (pressed || inativo) && { opacity: 0.6 },
      ]}
      accessibilityRole="button"
      accessibilityState={{ disabled: inativo, busy: carregando }}
    >
      {carregando ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <>
          {icone ? <Ionicons name={icone} size={18} color="#fff" /> : null}
          <Text style={styles.botaoTexto}>{rotulo}</Text>
        </>
      )}
    </Pressable>
  );
}

export function MensagemErro({ texto }: { texto?: string }) {
  if (!texto) return null;
  return (
    <View style={styles.erro} accessibilityRole="alert">
      <Ionicons name="alert-circle" size={18} color={cores.erro} />
      <Text style={styles.erroTexto}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  rotulo: { color: cores.textoSecundario, fontSize: 13, fontWeight: '600' },
  input: {
    color: cores.texto,
    fontSize: 16,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: cores.superficie,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: cores.destaque,
  },
  secundario: { backgroundColor: cores.superficie, borderWidth: StyleSheet.hairlineWidth, borderColor: cores.borda },
  perigo: { backgroundColor: cores.erro },
  botaoTexto: { color: '#fff', fontWeight: '600', fontSize: 15 },
  erro: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#3A1517',
  },
  erroTexto: { color: cores.texto, flex: 1 },
});
