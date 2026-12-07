// Passa ao core (@telinha/core) o que ele precisa saber deste aparelho.
// É importado primeiro no _layout raiz, antes de qualquer pedido a servidores.
import { configurarAparelho } from '@telinha/core/sources/jellyfin';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

configurarAparelho({
  nome: Constants.deviceName || Platform.OS,
  versao: Constants.expoConfig?.version ?? '0.1.0',
  plataforma: Platform.OS,
});
