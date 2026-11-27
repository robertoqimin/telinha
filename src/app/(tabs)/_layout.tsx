import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { ComponentProps } from 'react';
import { ColorValue } from 'react-native';
import { cores, useTemaAtual } from '../../theme';

type Icone = ComponentProps<typeof Ionicons>['name'];

function icone(nome: Icone) {
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={nome} size={size} color={color as string} />;
  }
  return TabIcon;
}

export default function TabsLayout() {
  useTemaAtual();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: cores.fundo },
        headerTintColor: cores.texto,
        headerShadowVisible: false,
        tabBarStyle: { backgroundColor: cores.fundo, borderTopColor: cores.borda },
        tabBarActiveTintColor: cores.destaque,
        tabBarInactiveTintColor: cores.textoSecundario,
        sceneStyle: { backgroundColor: cores.fundo },
      }}
    >
      <Tabs.Screen name="inicio" options={{ title: 'Início', tabBarIcon: icone('home') }} />
      <Tabs.Screen name="canais" options={{ title: 'Canais', tabBarIcon: icone('tv') }} />
      <Tabs.Screen name="biblioteca" options={{ title: 'Biblioteca', tabBarIcon: icone('albums') }} />
      <Tabs.Screen name="ajustes" options={{ title: 'Ajustes', tabBarIcon: icone('settings') }} />
    </Tabs>
  );
}
