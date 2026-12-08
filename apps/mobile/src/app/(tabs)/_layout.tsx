import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Tabs } from 'expo-router';
import { ComponentProps } from 'react';
import { ColorValue, Platform, Pressable, useWindowDimensions } from 'react-native';
import { cores, useTemaAtual } from '../../theme';

type Icone = ComponentProps<typeof Ionicons>['name'];

function icone(nome: Icone) {
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={nome} size={size} color={color as string} />;
  }
  return TabIcon;
}

/** Largura a partir da qual o computador mostra as abas numa barra lateral, em vez de embaixo. */
const LARGURA_BARRA_LATERAL = 900;

export default function TabsLayout() {
  useTemaAtual();
  const { width } = useWindowDimensions();
  const lateral = Platform.OS === 'web' && width >= LARGURA_BARRA_LATERAL;
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: cores.fundo },
        headerTintColor: cores.texto,
        headerShadowVisible: false,
        ...(lateral
          ? {
              tabBarPosition: 'left',
              tabBarVariant: 'material',
              tabBarLabelPosition: 'beside-icon',
              tabBarStyle: { backgroundColor: cores.superficie, borderRightColor: cores.borda, minWidth: 200 },
            }
          : { tabBarStyle: { backgroundColor: cores.fundo, borderTopColor: cores.borda } }),
        tabBarActiveTintColor: cores.destaque,
        tabBarInactiveTintColor: cores.textoSecundario,
        sceneStyle: { backgroundColor: cores.fundo },
      }}
    >
      <Tabs.Screen name="inicio" options={{ title: 'Início', tabBarIcon: icone('home') }} />
      <Tabs.Screen
        name="canais"
        options={{
          title: 'Canais',
          tabBarIcon: icone('tv'),
          // Igual ao + da Biblioteca: adiciona uma lista de canais (link, arquivo ou QR code).
          headerRight: () => (
            <Pressable
              onPress={() => router.push('/listas/adicionar')}
              hitSlop={12}
              style={{ marginRight: 16 }}
              accessibilityLabel="Adicionar lista de canais"
            >
              <Ionicons name="add" size={28} color={cores.destaque} />
            </Pressable>
          ),
        }}
      />
      <Tabs.Screen name="biblioteca" options={{ title: 'Biblioteca', tabBarIcon: icone('albums') }} />
      <Tabs.Screen name="ajustes" options={{ title: 'Ajustes', tabBarIcon: icone('settings') }} />
    </Tabs>
  );
}
