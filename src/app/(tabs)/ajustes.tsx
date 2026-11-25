import Constants from 'expo-constants';
import { StyleSheet, Text, View } from 'react-native';
import { EmptyState } from '../../components/EmptyState';
import { cores } from '../../theme';

export default function Ajustes() {
  return (
    <View style={{ flex: 1 }}>
      <EmptyState
        icone="list-outline"
        titulo="Minhas listas"
        texto="Adicionar e gerenciar listas IPTV chega na Fase 3."
      />
      <Text style={styles.versao}>Versão {Constants.expoConfig?.version ?? '—'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  versao: { color: cores.textoSecundario, textAlign: 'center', padding: 16, fontSize: 12 },
});
