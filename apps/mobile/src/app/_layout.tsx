import '../configurarCore';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Dialogo } from '../components/Dialogo';
import { FolhaOpcoes } from '../components/FolhaOpcoes';
import { InfoItem } from '../components/InfoItem';
import { opcoesDaJanela } from '../components/JanelaCentral';
import { useFolhaCentral } from '../components/folhaCentral';
import { MenuCanal } from '../components/MenuCanal';
import { PreviaFlutuante } from '../components/PreviaFlutuante';
import { useVerificacaoAutomatica } from '../hooks/useCanais';
import { useEstiloDaJanela } from '../hooks/useEstiloDaJanela';
import { rotacaoDoSistema } from '../hooks/useRotacaoDoPlayer';
import { useAtualizacao } from '../store/atualizacao';
import { useBiblioteca } from '../store/biblioteca';
import { useEpgAutomatico } from '../store/epg';
import { useFavoritos } from '../store/favoritos';
import { useContinuar } from '../store/continuar';
import { useFontes } from '../store/fontes';
import { useHistorico } from '../store/historico';
import { usePlaylists } from '../store/playlists';
import { usePreferenciasPlayer } from '../store/preferenciasPlayer';
import { useProgressoStremio } from '../store/progressoStremio';
import { cores, useTema, useTemaAtual, useTemaDoSistema } from '../theme';

// A tela de abertura (logo) fica até os canais estarem prontos, em vez de mostrar telas vazias.
SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 250, fade: true });
/** Tempo máximo com a tela de abertura; depois disso o esqueleto com mensagens assume. */
const ABERTURA_MAXIMA_MS = 3000;

export default function RootLayout() {
  useTemaAtual();
  useTemaDoSistema();
  const esquema = useTema((s) => s.esquema);
  // No computador, as telas de adicionar abrem como uma janela no meio, por cima do app.
  const central = useFolhaCentral();
  useEstiloDaJanela(esquema);
  const iniciar = usePlaylists((s) => s.iniciar);
  const prontos = usePlaylists((s) => s.iniciado && !s.carregando);
  const iniciado = usePlaylists((s) => s.iniciado);

  useEffect(() => {
    if (iniciado) SplashScreen.hideAsync().catch(() => {});
  }, [iniciado]);
  useEffect(() => {
    const t = setTimeout(() => SplashScreen.hideAsync().catch(() => {}), ABERTURA_MAXIMA_MS);
    return () => clearTimeout(t);
  }, []);
  useVerificacaoAutomatica();
  useEpgAutomatico(prontos);

  useEffect(() => {
    // Gira com o celular se a rotação automática estiver ligada; nunca de cabeça para baixo.
    rotacaoDoSistema().catch(() => {});
    // Carrega os canais do cache e, na primeira abertura, baixa a lista padrão.
    iniciar();
    useFavoritos.getState().carregar();
    useHistorico.getState().carregar();
    useBiblioteca.getState().carregar();
    useFontes.getState().carregar();
    useContinuar.getState().carregar();
    useProgressoStremio.getState().carregar();
    usePreferenciasPlayer.getState().carregar();
    useTema.getState().carregar();
    // Versão nova do app: no máximo uma consulta por dia ao GitHub.
    useAtualizacao.getState().carregar();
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
        <Stack.Screen name="listas/index" options={central ? opcoesDaJanela(true, 'Minhas listas') : { title: 'Minhas listas' }} />
        <Stack.Screen name="listas/adicionar" options={opcoesDaJanela(central, 'Adicionar lista')} />
        <Stack.Screen name="fontes/adicionar" options={opcoesDaJanela(central, 'Adicionar servidor')} />
        <Stack.Screen name="jellyfin/item" options={{ title: '', headerBackTitle: 'Voltar' }} />
        <Stack.Screen name="jellyfin/biblioteca" options={{ title: 'Biblioteca', headerBackTitle: 'Voltar' }} />
        <Stack.Screen name="fontes/addon" options={opcoesDaJanela(central, 'Adicionar add-on')} />
        <Stack.Screen
          name="fontes/addons"
          options={central ? opcoesDaJanela(true, 'Add-ons do Stremio') : { title: 'Add-ons do Stremio', headerBackTitle: 'Voltar' }}
        />
        <Stack.Screen name="stremio/item" options={{ title: '', headerBackTitle: 'Voltar' }} />
        <Stack.Screen name="stremio/catalogo" options={{ title: 'Catálogo', headerBackTitle: 'Voltar' }} />
        <Stack.Screen name="stremio/links" options={opcoesDaJanela(central, 'Escolher link')} />
        <Stack.Screen name="stremio/assistir" options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="jellyfin/assistir" options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade' }} />
      </Stack>
      <MenuCanal />
      <FolhaOpcoes />
      <InfoItem />
      <PreviaFlutuante />
      <Dialogo />
    </GestureHandlerRootView>
  );
}
