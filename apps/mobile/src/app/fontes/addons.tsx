import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { EmptyState } from '../../components/EmptyState';
import { JanelaCentral } from '../../components/JanelaCentral';
import { perguntar } from '../../components/Dialogo';
import { mostrarOpcoes } from '../../components/FolhaOpcoes';
import { PedirNome } from '../../components/PedirNome';
import { AddonStremio, nomeDoAddon } from '@telinha/core/sources/stremio';
import { useFontes } from '../../store/fontes';
import { cores, criarEstilos, useTemaAtual } from '../../theme';
import { TOQUE } from '../../textos';

function recursosDe(a: AddonStremio) {
  const nomes = (a.manifesto.resources ?? []).map((r) => (typeof r === 'string' ? r : r.name));
  const r: string[] = [];
  if (a.manifesto.catalogs?.length) r.push(`${a.manifesto.catalogs.length} ${a.manifesto.catalogs.length === 1 ? 'catálogo' : 'catálogos'}`);
  if (nomes.includes('meta')) r.push('detalhes');
  if (nomes.includes('stream')) r.push('links de vídeo');
  return r.join(' · ');
}

const adicionar = () => router.push('/fontes/addon');

/** No computador não dá para puxar a lista para atualizar: lá há um botão no cabeçalho. */
const computador = Platform.OS === 'web';

/** Add-ons do Stremio instalados: abrir, renomear, remover. Instalar fica no + (fontes/addon). */
export default function AddonsStremio() {
  useTemaAtual();
  const addons = useFontes((s) => s.addons);
  const [renomeando, setRenomeando] = useState<{ id: string; nome: string } | null>(null);
  const [atualizando, setAtualizando] = useState(false);

  function opcoes(a: AddonStremio) {
    const nome = nomeDoAddon(a);
    const remover = () =>
      perguntar({
        titulo: 'Remover add-on?',
        mensagem: `"${nome}" sai da Biblioteca.`,
        confirmar: 'Remover',
        perigo: true,
        acao: () => useFontes.getState().removerAddon(a.id),
      });
    mostrarOpcoes(
      nome,
      [
        ...(a.manifesto.catalogs?.length
          ? [
              {
                texto: 'Abrir na Biblioteca',
                icone: 'albums-outline' as const,
                acao: () => {
                  useFontes.getState().selecionar(a.id);
                  router.navigate('/biblioteca');
                },
              },
            ]
          : []),
        { texto: 'Renomear', icone: 'pencil-outline', acao: () => setRenomeando({ id: a.id, nome }) },
        { texto: 'Remover add-on', icone: 'trash-outline', acao: remover, perigo: true },
      ],
      a.url,
    );
  }

  async function atualizar() {
    setAtualizando(true);
    try {
      await useFontes.getState().atualizarAddons();
    } finally {
      setAtualizando(false);
    }
  }

  // No cabeçalho da tela (celular) ou da janela (computador).
  const botoes = (
    <View style={styles.acoes}>
      {computador && addons.length ? (
        atualizando ? (
          <ActivityIndicator color={cores.textoSecundario} />
        ) : (
          <Pressable onPress={atualizar} hitSlop={12} accessibilityLabel="Atualizar catálogos">
            <Ionicons name="refresh" size={22} color={cores.texto} />
          </Pressable>
        )
      ) : null}
      <Pressable onPress={adicionar} hitSlop={12} accessibilityLabel="Adicionar add-on">
        <Ionicons name="add" size={28} color={cores.destaque} />
      </Pressable>
    </View>
  );

  return (
    <JanelaCentral titulo="Add-ons do Stremio" acoes={botoes}>
      <Stack.Screen options={{ headerRight: () => botoes }} />
      <FlatList
        data={addons}
        keyExtractor={(a) => a.id}
        contentContainerStyle={[styles.container, !addons.length && { flex: 1 }]}
        refreshControl={
          computador ? undefined : <RefreshControl refreshing={atualizando} onRefresh={atualizar} tintColor={cores.textoSecundario} />
        }
        ListHeaderComponent={
          addons.length ? <Text style={styles.ajuda}>{TOQUE} num add-on para abrir, renomear ou remover.{' '}
              {computador ? 'Use o botão de atualizar, no topo, para buscar os catálogos de novo.' : 'Puxe para atualizar os catálogos.'}
            </Text> : undefined
        }
        ListEmptyComponent={
          <EmptyState
            icone="extension-puzzle-outline"
            titulo="Nenhum add-on instalado"
            texto="Add-ons trazem catálogos de filmes e séries e links de vídeo para a Biblioteca."
            acao={{ rotulo: 'Adicionar add-on', onPress: adicionar }}
          />
        }
        renderItem={({ item: a }) => (
          <Pressable
            onPress={() => opcoes(a)}
            style={({ pressed }) => [styles.addon, pressed && { opacity: 0.6 }]}
            accessibilityRole="button"
            accessibilityLabel={[nomeDoAddon(a), recursosDe(a)].filter(Boolean).join(', ')}
            accessibilityHint="Abre as opções do add-on"
          >
            <View style={styles.logo}>
              {a.manifesto.logo ? (
                <Image source={{ uri: a.manifesto.logo }} style={StyleSheet.absoluteFill} contentFit="contain" />
              ) : (
                <Ionicons name="extension-puzzle" size={22} color={cores.textoSecundario} />
              )}
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.nome} numberOfLines={1}>
                {nomeDoAddon(a)}
                {a.manifesto.version ? <Text style={styles.versao}>  v{a.manifesto.version}</Text> : null}
              </Text>
              <Text style={styles.ajuda} numberOfLines={1}>{recursosDe(a)}</Text>
              {a.manifesto.description ? <Text style={styles.ajuda} numberOfLines={2}>{a.manifesto.description}</Text> : null}
            </View>
            <Ionicons name="ellipsis-horizontal" size={20} color={cores.textoSecundario} />
          </Pressable>
        )}
      />
      <PedirNome
        visivel={!!renomeando}
        titulo="Renomear add-on"
        valorInicial={renomeando?.nome ?? ''}
        onConfirmar={(nome) => renomeando && useFontes.getState().renomearAddon(renomeando.id, nome)}
        onFechar={() => setRenomeando(null)}
      />
    </JanelaCentral>
  );
}

const styles = criarEstilos((cores) => ({
  // No computador a lista não estica na janela toda.
  container: { padding: 16, gap: 10, width: '100%', maxWidth: 760, alignSelf: 'center' },
  acoes: { flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: 4 },
  ajuda: { color: cores.textoSecundario, fontSize: 13 },
  addon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: cores.superficie,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  logo: {
    width: 44,
    height: 44,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: cores.fundo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nome: { color: cores.texto, fontSize: 15, fontWeight: '600' },
  versao: { color: cores.textoSecundario, fontSize: 12, fontWeight: '400' },
}));
