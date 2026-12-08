import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Tabs } from 'expo-router';
import { ComponentProps } from 'react';
import { ColorValue, Pressable, useWindowDimensions } from 'react-native';
import { cores, useTemaAtual } from '../../theme';
import { BarraSuperior } from '../../components/BarraSuperior';
import { temBarraSuperior } from '../../tamanhos';

type Icone = ComponentProps<typeof Ionicons>['name'];

function icone(nome: Icone) {
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={nome} size={size} color={color as string} />;
  }
  return TabIcon;
}

export default function TabsLayout() {
  useTemaAtual();
  const { width } = useWindowDimensions();
  // Computador com janela larga: logo, abas, busca e "Adicionar" numa barra no topo, sem o título de cada aba.
  const noTopo = temBarraSuperior(width);
  return (
    <Tabs
      tabBar={noTopo ? (props) => <BarraSuperior {...props} /> : undefined}
      screenOptions={{
        headerStyle: { backgroundColor: cores.fundo },
        headerTintColor: cores.texto,
        headerShadowVisible: false,
        ...(noTopo
          ? { tabBarPosition: 'top', headerShown: false }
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
