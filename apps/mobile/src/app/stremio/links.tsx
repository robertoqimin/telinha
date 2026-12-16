import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView } from 'react-native';
import { JanelaCentral } from '../../components/JanelaCentral';
import { ListaLinks } from '../../components/ListaLinks';
import { useCarregar } from '../../hooks/useCarregar';
import * as st from '@telinha/core/sources/stremio';
import { useFontes } from '../../store/fontes';
import { useTemaAtual } from '../../theme';

type Params = { addon: string; tipo: string; videoId: string; metaId: string; nome: string; rotulo: string; imagem: string };

/** Escolha do link de um episódio. */
export default function LinksStremio() {
  useTemaAtual();
  const p = useLocalSearchParams<Params>();
  const addons = useFontes((s) => s.addons);
  // Detalhes da série (já guardados da tela anterior) para a lista de episódios no player.
  const { dados: meta } = useCarregar(() => st.meta(addons, p.tipo, p.metaId, p.addon), [addons, p.tipo, p.metaId, p.addon]);
  const titulo = [p.nome, p.rotulo].filter(Boolean).join(' · ');
  return (
    <JanelaCentral titulo={titulo || 'Escolher link'}>
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Stack.Screen options={{ title: titulo || 'Escolher link' }} />
      <ListaLinks
        tipo={p.tipo}
        videoId={p.videoId}
        meta={meta}
        contexto={{
          videoId: p.videoId,
          metaId: p.metaId,
          tipo: p.tipo,
          addonId: p.addon,
          nome: p.nome,
          rotulo: p.rotulo || undefined,
          imagem: p.imagem || undefined,
        }}
      />
    </ScrollView>
    </JanelaCentral>
  );
}
