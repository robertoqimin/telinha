import { Stack } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { MenuCanal } from '../components/MenuCanal';
import { useVerificacaoAutomatica } from '../hooks/useCanais';
import { useBiblioteca } from '../store/biblioteca';
import { useEpgAutomatico } from '../store/epg';
import { useFavoritos } from '../store/favoritos';
import { useHistorico } from '../store/historico';
import { usePlaylists } from '../store/playlists';
import { cores, useTema, useTemaAtual, useTemaDoSistema } from '../theme';

export default function RootLayout() {
  useTemaAtual();
  useTemaDoSistema();
  const esquema = useTema((s) => s.esquema);
  const iniciar = usePlaylists((s) => s.iniciar);
  const prontos = usePlaylists((s) => s.iniciado && !s.carregando);
  useVerificacaoAutomatica();
  useEpgAutomatico(prontos);

  useEffect(() => {
    // O app fica em retrato; só o player libera a rotação.
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    // Carrega os canais do cache e, na primeira abertura, baixa a lista padrão.
    iniciar();
    useFavoritos.getState().carregar();
    useHistorico.getState().carregar();
    useBiblioteca.getState().carregar();
    useTema.getState().carregar();
  }, [iniciar]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: cores.fundo }}>
      <StatusBar style={esquema === 'claro' ? 'dark' : 'light'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: cores.fundo },
          headerTintColor: cores.texto,
          contentStyle: { backgroundColor: cores.fundo },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="player/[id]" options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="midia/[id]" options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="listas/index" options={{ title: 'Minhas listas' }} />
        <Stack.Screen name="listas/adicionar" options={{ title: 'Adicionar lista', presentation: 'modal' }} />
      </Stack>
      <MenuCanal />
    </GestureHandlerRootView>
  );
}
