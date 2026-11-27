import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { cores, criarEstilos, useTemaAtual } from '../theme';

export function ChannelLogo({ uri, tamanho = 44 }: { uri?: string; tamanho?: number }) {
  useTemaAtual();
  const [falhou, setFalhou] = useState(false);
  const estilo = [styles.caixa, { width: tamanho, height: tamanho }];
  if (!uri || falhou) {
    return (
      <View style={estilo}>
        <Ionicons name="tv-outline" size={tamanho * 0.5} color={cores.textoSecundario} />
      </View>
    );
  }
  return (
    <View style={estilo}>
      <Image
        source={uri}
        style={{ width: tamanho - 8, height: tamanho - 8 }}
        contentFit="contain"
        cachePolicy="disk"
        recyclingKey={uri}
        transition={150}
        onError={() => setFalhou(true)}
      />
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  caixa: {
    borderRadius: 8,
    backgroundColor: cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
}));
